begin;
-- Moderação automática, recurso, guarda de provas e idade mínima de 18 anos.
alter table public.messages add column is_hidden boolean not null default false;
alter table public.direct_messages add column is_hidden boolean not null default false;

alter policy r on public.messages using ((not is_hidden or user_id=auth.uid()) and not app.blocked(user_id)
  and exists(select 1 from public.channels c where c.id=channel_id and app.role_in(c.group_id) is not null));
alter policy r on public.direct_messages using (sender_id=auth.uid() or (recipient_id=auth.uid() and not is_hidden));

-- Cópia do que foi denunciado por risco a criança: sobrevive a quem apagar o conteúdo ou a conta (6 meses).
create table app.evidence (
  id bigint generated always as identity primary key,
  kind text not null, target text not null, author_id uuid, author_email text,
  content text, media_url text, reason text, reporter_id uuid,
  created_at timestamptz not null default now());
alter table app.evidence enable row level security;

-- Avisa o autor pelo Suporte, onde ele também pode recorrer respondendo.
create function app.tell(who uuid, subject text, body text) returns void language plpgsql security definer set search_path='' as $$
declare t bigint;
begin
  insert into public.support_tickets(user_id, subject, status) values (who, subject, 'answered') returning id into t;
  insert into public.support_messages(ticket_id, from_admin, content) values (t, true, body);
end $$;
revoke execute on function app.tell(uuid,text,text) from public, anon, authenticated;

create or replace function app.after_report() returns trigger language plpgsql security definer set search_path='' as $$
declare kind text; target text; author uuid; body text; media text; hidden boolean := false;
begin
  if new.post_id is not null then
    kind := 'post'; target := new.post_id::text;
    select p.user_id, p.content, p.media_url into author, body, media from public.posts p where p.id=new.post_id;
    if (select count(distinct reporter_id) from public.reports where post_id=new.post_id) >= 3 then
      update public.posts set is_hidden=true where id=new.post_id and not is_hidden; hidden := found;
    end if;
  elsif new.message_id is not null then
    kind := 'message'; target := new.message_id::text;
    select m.user_id, m.content into author, body from public.messages m where m.id=new.message_id;
    if (select count(distinct reporter_id) from public.reports where message_id=new.message_id) >= 3 then
      update public.messages set is_hidden=true where id=new.message_id and not is_hidden; hidden := found;
    end if;
  elsif new.dm_id is not null then
    kind := 'dm'; target := new.dm_id::text;
    select d.sender_id, d.content into author, body from public.direct_messages d where d.id=new.dm_id;
    if new.category='child' then
      update public.direct_messages set is_hidden=true where id=new.dm_id and not is_hidden; hidden := found;
    end if;
  else
    kind := 'user'; target := new.reported_user_id::text; author := new.reported_user_id;
    select p.bio, p.avatar_url into body, media from public.profiles p where p.id=new.reported_user_id;
  end if;
  if new.category='child' then
    insert into app.evidence(kind, target, author_id, author_email, content, media_url, reason, reporter_id)
    values (kind, target, author, (select email from auth.users where id=author), body, media, new.reason, new.reporter_id);
  end if;
  if hidden then
    perform app.tell(author, 'Conteúdo ocultado para análise',
      'Um conteúdo seu foi ocultado automaticamente depois de denúncia e será revisado por uma pessoa. Se achar que foi engano, responda aqui.');
  end if;
  return null;
end $$;

create or replace function public.admin_moderate(kind text, target text, remove boolean) returns void language plpgsql security definer set search_path='' as $$
declare what text; author uuid;
begin
  perform app.require_admin();
  select left(string_agg(app.category_name(category), ', '),300) into what from public.reports r
   where (kind='post' and r.post_id::text=target) or (kind='message' and r.message_id::text=target)
      or (kind='dm' and r.dm_id::text=target) or (kind='user' and r.reported_user_id::text=target);
  perform app.log(case when remove then 'removeu' else 'manteve' end, kind||' '||target, coalesce(what,''));
  if kind='post' then
    if remove then delete from public.posts where id=target::bigint returning user_id into author;
    else delete from public.reports where post_id=target::bigint; update public.posts set is_hidden=false where id=target::bigint; end if;
  elsif kind='message' then
    if remove then delete from public.messages where id=target::bigint returning user_id into author;
    else delete from public.reports where message_id=target::bigint; update public.messages set is_hidden=false where id=target::bigint; end if;
  elsif kind='dm' then
    if remove then delete from public.direct_messages d where d.id=target::bigint and exists(select 1 from public.reports r where r.dm_id=d.id) returning sender_id into author;
    else delete from public.reports where dm_id=target::bigint; update public.direct_messages set is_hidden=false where id=target::bigint; end if;
  elsif kind='user' then
    if remove then
      if exists(select 1 from app.admins where user_id=target::uuid) then raise exception 'Essa conta é de administração'; end if;
      delete from auth.users where id=target::uuid;
    else delete from public.reports where reported_user_id=target::uuid; end if;
  end if;
  if author is not null then
    perform app.tell(author, 'Conteúdo removido pela moderação',
      'Uma pessoa da administração analisou e removeu um conteúdo seu. Motivo denunciado: '||coalesce(what,'regras de uso')||'. Para recorrer, responda aqui em até 10 dias.');
  end if;
end $$;

select cron.schedule('lendo-provas', '30 6 * * *', $c$delete from app.evidence where created_at < now() - interval '6 months'$c$);

-- ===== Idade, monitoramento dos pais e palavras proibidas =====
create table app.ages (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  birth date not null,
  store_max int);               -- teto informado pela Play Store (só diminui a idade)
create table app.guardians (
  minor_id uuid primary key references public.profiles(id) on delete cascade,
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  social_allowed boolean not null default true,
  created_at timestamptz not null default now(),
  check (minor_id <> guardian_id));
create index on app.guardians (guardian_id);
create table app.link_codes (
  code text primary key,
  minor_id uuid not null unique references public.profiles(id) on delete cascade,
  expires_at timestamptz not null);
create table app.link_tries (user_id uuid primary key references public.profiles(id) on delete cascade, since timestamptz not null, n int not null);
alter table app.ages enable row level security;
alter table app.guardians enable row level security;
alter table app.link_codes enable row level security;
alter table app.link_tries enable row level security;

-- Cadastro: 13 anos ou mais. A data fica em tabela privada, fora dos dados da conta.
create or replace function app.new_user() returns trigger language plpgsql security definer set search_path='' as $$
declare u text; n text; born date;
begin
  born := (new.raw_user_meta_data->>'birth_date')::date;
  if born is null or born > (current_date - interval '13 years')::date or born < date '1900-01-01' then
    raise exception 'O Lendo é para pessoas com 13 anos ou mais';
  end if;
  u := lower(coalesce(new.raw_user_meta_data->>'username',''));
  if u !~ '^[a-z0-9_.]{3,30}$' or exists(select 1 from public.profiles where username=u) then
    u := 'leitor_' || substr(replace(new.id::text,'-',''),1,10);
  end if;
  n := left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''), u), 80);
  insert into public.profiles(id, username, display_name) values (new.id, u, n);
  insert into app.ages(user_id, birth) values (new.id, born);
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'birth_date' where id=new.id;
  return new;
end $$;

-- Quem já tinha conta e mandou a data no cadastro
insert into app.ages(user_id, birth)
  select u.id, (u.raw_user_meta_data->>'birth_date')::date from auth.users u join public.profiles p on p.id=u.id
  where u.raw_user_meta_data ? 'birth_date' on conflict do nothing;
update auth.users set raw_user_meta_data = raw_user_meta_data - 'birth_date' where raw_user_meta_data ? 'birth_date';
-- Contas de demonstração são adultas
insert into app.ages(user_id, birth)
  select u.id, date '1990-01-01' + (abs(hashtext(u.id::text)) % 4000) from auth.users u join public.profiles p on p.id=u.id
  where u.email like '%@demo.lendo.invalid' on conflict do nothing;

-- Idade conhecida (nula para conta antiga sem data)
create function app.age_of(uid uuid) returns int language sql stable security definer set search_path='' as
$$ select least(extract(year from age(current_date, birth))::int, store_max) from app.ages where user_id=uid $$;
-- Faixa: 1 = 13 a 16, 2 = 17, 3 = adulto. Conta antiga sem data conta como adulta até informar.
create function app.band(uid uuid) returns int language sql stable security definer set search_path='' as
$$ select case when coalesce(app.age_of(uid),18) >= 18 then 3 when app.age_of(uid) = 17 then 2 else 1 end $$;
-- Pode publicar e conversar? Até 16, só com responsável vinculado e liberando.
create function app.social_ok(uid uuid) returns boolean language sql stable security definer set search_path='' as
$$ select app.band(uid) > 1 or exists(select 1 from app.guardians where minor_id=uid and social_allowed) $$;

create function app.require_social() returns void language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is not null and not app.social_ok(auth.uid()) then
    raise exception 'Seu perfil está no modo leitura. Publicar e conversar só com o monitoramento dos pais.';
  end if;
end $$;

-- Motivo para não poder chamar no privado (nulo = pode). Nunca revela que alguém é menor sem monitoramento.
create function app.dm_reason(a uuid, b uuid) returns text language plpgsql stable security definer set search_path='' as $$
begin
  if not app.social_ok(a) then return 'Seu perfil está no modo leitura. Conversar só com o monitoramento dos pais.'; end if;
  if exists(select 1 from app.guardians where (minor_id=a and guardian_id=b) or (minor_id=b and guardian_id=a)) then return null; end if;
  if not app.social_ok(b) then return 'Essa pessoa não está recebendo mensagens.'; end if;
  if app.band(a) <> app.band(b) then
    if exists(select 1 from app.guardians where minor_id=b) then
      return 'Conta monitorada pelos pais: só conversa no privado com pessoas da mesma faixa de idade.';
    end if;
    if app.band(a) < 3 then return 'Por segurança, na sua idade o privado é só com pessoas da mesma faixa de idade.'; end if;
    return 'Por segurança, essa pessoa não recebe mensagens suas.';
  end if;
  return null;
end $$;

create or replace function app.can_dm(other uuid) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.follows where follower_id=auth.uid() and following_id=other)
      and exists(select 1 from public.follows where follower_id=other and following_id=auth.uid())
      and not app.blocked(other) and app.dm_reason(auth.uid(), other) is null $$;
create function public.dm_block_reason(other uuid) returns text language sql stable security definer set search_path='' as
$$ select coalesce(app.dm_reason(auth.uid(), other),
   case when not app.can_dm(other) then 'Vocês precisam se seguir para conversar.' end) $$;

-- Palavras proibidas: valem para todos. A lista pode crescer direto nesta tabela (expressão regular, sem acento).
create table app.banned_words (pattern text primary key);
alter table app.banned_words enable row level security;
insert into app.banned_words values
('porno?s?|pornografi[ac]'),
('nudes?'),
('boquete'),
('punheta'),
('siririca'),
('buceta'),
('xoxota'),
('piroca'),
('pirocao'),
('rola dura'),
('pau duro'),
('gozar na'),
('gozei'),
('foder'),
('fode[rm]?[- ]?se'),
('fodase'),
('transar com voce'),
('quero transar'),
('tesao'),
('pelada? pra mim'),
('foto pelad[oa]'),
('manda(r)? (uma )?foto (sua|pelad[oa]|sem roupa)'),
('manda nude'),
('nao conta (isso )?(pra|para) (ninguem|seus pais|sua mae|seu pai)'),
('nosso segredo'),
('apaga (essa|a) conversa'),
('putinha'),
('vagabund[ao]'),
('piranha safada'),
('arrombad[oa]'),
('filh[oa] da puta'),
('fdp'),
('vai se foder'),
('vsf'),
('vtnc'),
('vai tomar no cu'),
('viado de merda'),
('viadinho'),
('bichinha'),
('sapatao nojent[oa]'),
('macaco preto'),
('preto fedido'),
('retardad[oa]'),
('mongoloide'),
('aleijad[oa] de merda'),
('se mata'),
('vai se matar'),
('te mato'),
('vou te matar'),
('vou te pegar na saida'),
('cp link'),
('pack de menor');
create function app.plain(t text) returns text language sql immutable set search_path='' as $$
  select regexp_replace(
    translate(lower(coalesce(t,'')), 'áàâãäéèêëíìîïóòôõöúùûüç013457@$', 'aaaaaeeeeiiiiooooouuuucoieastas'),
    '(\m[a-z])[.\-_* ]+(?=[a-z]\M)', '\1', 'g') $$;
create function app.has_banned(t text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from app.banned_words w where app.plain(t) ~ ('\m(' || w.pattern || ')\M')) $$;

create function app.content_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare d jsonb := to_jsonb(new); txt text; expected text;
begin
  if auth.uid() is null then return new; end if;
  if tg_table_name in ('posts','messages','direct_messages','groups') and tg_op='INSERT' then perform app.require_social(); end if;
  txt := concat_ws(' ', d->>'content', d->>'bio', d->>'display_name', d->>'name', d->>'description', d->>'goal_text', d->>'label');
  if d->>'book_id' is not null and tg_table_name in ('messages','direct_messages') then
    select '📖 '||title||' — '||author into expected from public.books where id=(d->>'book_id')::bigint;
    if d->>'content' = expected then return new; end if;
  end if;
  if app.has_banned(txt) then
    raise exception 'Seu texto tem uma palavra ou frase que não é permitida no Lendo. Mude e tente de novo.';
  end if;
  return new;
end $$;
create trigger content_guard before insert or update of content on public.posts for each row execute function app.content_guard();
create trigger content_guard before insert on public.messages for each row execute function app.content_guard();
create trigger content_guard before insert on public.direct_messages for each row execute function app.content_guard();
create trigger content_guard before insert or update on public.groups for each row execute function app.content_guard();
create trigger content_guard before insert or update of display_name, bio on public.profiles for each row execute function app.content_guard();
create trigger content_guard before insert or update on public.poll_options for each row execute function app.content_guard();

-- O que o app mostra
create function public.my_age() returns jsonb language sql stable security definer set search_path='' as
$$ select jsonb_build_object('age', app.age_of(auth.uid()), 'social', app.social_ok(auth.uid()),
  'guardian', (select p.display_name from app.guardians g join public.profiles p on p.id=g.guardian_id where g.minor_id=auth.uid())) $$;
create function public.set_birth(born date) returns void language plpgsql security definer set search_path='' as $$
begin
  if born is null or born > (current_date - interval '13 years')::date or born < date '1900-01-01' then
    raise exception 'O Lendo é para pessoas com 13 anos ou mais';
  end if;
  insert into app.ages(user_id, birth) values (auth.uid(), born) on conflict do nothing;
end $$;
create function public.store_age(upper_age int) returns void language sql security definer set search_path='' as
$$ update app.ages set store_max=least(store_max, upper_age) where user_id=auth.uid() and upper_age between 13 and 120 $$;
-- Idade só de adulto. De menor, só aparece se é monitorado.
create function public.people_badges(ids uuid[]) returns table (id uuid, age int, monitored boolean)
language sql stable security definer set search_path='' as
$$ select p.id, case when app.age_of(p.id) >= 18 then app.age_of(p.id) end,
     coalesce(app.age_of(p.id) < 18, false) and exists(select 1 from app.guardians g where g.minor_id=p.id)
   from public.profiles p where p.id = any(ids[1:200]) $$;

-- Vínculo com o responsável
create function public.guardian_code() returns text language plpgsql security definer set search_path='' as $$
declare c text := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
begin
  if coalesce(app.age_of(auth.uid()),18) >= 18 then raise exception 'O código é só para menores de 18'; end if;
  if exists(select 1 from app.guardians where minor_id=auth.uid()) then raise exception 'Sua conta já tem um responsável'; end if;
  insert into app.link_codes(code, minor_id, expires_at) values (c, auth.uid(), now()+interval '1 day')
    on conflict (minor_id) do update set code=excluded.code, expires_at=excluded.expires_at;
  return c;
end $$;
create function public.guardian_link(code text) returns text language plpgsql security definer set search_path='' as $$
declare kid uuid; tries int;
begin
  if coalesce(app.age_of(auth.uid()),0) < 18 then raise exception 'Só um adulto, com a data de nascimento informada, pode ser o responsável'; end if;
  insert into app.link_tries(user_id, since, n) values (auth.uid(), now(), 1) on conflict (user_id) do update
    set n=case when app.link_tries.since < now()-interval '1 hour' then 1 else app.link_tries.n+1 end,
        since=case when app.link_tries.since < now()-interval '1 hour' then now() else app.link_tries.since end
    returning n into tries;
  if tries > 10 then return 'Muitas tentativas. Espere uma hora.'; end if;
  delete from app.link_codes c where c.code=upper(btrim(guardian_link.code)) and c.expires_at>now() and c.minor_id<>auth.uid()
    returning minor_id into kid;
  if kid is null then return 'Código errado ou vencido. Peça um novo.'; end if;
  insert into app.guardians(minor_id, guardian_id) values (kid, auth.uid()) on conflict (minor_id) do nothing;
  return null;
end $$;
create function public.guardian_children() returns table (id uuid, username text, display_name text, social_allowed boolean, following text[], followers text[], groups text[], chats text[])
language sql stable security definer set search_path='' as
$$ select p.id, p.username, p.display_name, g.social_allowed,
     array(select x.display_name||' (@'||x.username||')' from public.follows f join public.profiles x on x.id=f.following_id where f.follower_id=p.id order by 1 limit 100),
     array(select x.display_name||' (@'||x.username||')' from public.follows f join public.profiles x on x.id=f.follower_id where f.following_id=p.id order by 1 limit 100),
     array(select gr.name from public.group_members m join public.groups gr on gr.id=m.group_id where m.user_id=p.id order by 1 limit 100),
     array(select distinct x.display_name||' (@'||x.username||')' from public.direct_messages d join public.profiles x on x.id=case when d.sender_id=p.id then d.recipient_id else d.sender_id end where p.id in (d.sender_id,d.recipient_id) limit 100)
   from app.guardians g join public.profiles p on p.id=g.minor_id where g.guardian_id=auth.uid() $$;
create function public.guardian_set(child uuid, allow boolean) returns void language sql security definer set search_path='' as
$$ update app.guardians set social_allowed=allow where minor_id=child and guardian_id=auth.uid() $$;
create function public.guardian_unlink(child uuid) returns void language sql security definer set search_path='' as
$$ delete from app.guardians where minor_id=child and guardian_id=auth.uid() $$;

revoke execute on function app.age_of(uuid), app.band(uuid), app.social_ok(uuid), app.require_social(), app.dm_reason(uuid,uuid), app.has_banned(text) from public, anon, authenticated;
revoke execute on function public.dm_block_reason(uuid), public.my_age(), public.set_birth(date), public.store_age(int), public.people_badges(uuid[]),
  public.guardian_code(), public.guardian_link(text), public.guardian_children(), public.guardian_set(uuid,boolean), public.guardian_unlink(uuid) from public, anon;
grant execute on function public.dm_block_reason(uuid), public.my_age(), public.set_birth(date), public.store_age(int), public.people_badges(uuid[]),
  public.guardian_code(), public.guardian_link(text), public.guardian_children(), public.guardian_set(uuid,boolean), public.guardian_unlink(uuid) to authenticated;
commit;
