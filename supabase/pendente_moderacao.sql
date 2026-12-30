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

-- Só maiores de 18. A data de nascimento é conferida no cadastro e descartada em seguida.
create or replace function app.new_user() returns trigger language plpgsql security definer set search_path='' as $$
declare u text; n text; born date;
begin
  born := (new.raw_user_meta_data->>'birth_date')::date;
  if born is null or born > (current_date - interval '18 years')::date or born < date '1900-01-01' then
    raise exception 'O Lendo é só para maiores de 18 anos';
  end if;
  u := lower(coalesce(new.raw_user_meta_data->>'username',''));
  if u !~ '^[a-z0-9_.]{3,30}$' or exists(select 1 from public.profiles where username=u) then
    u := 'leitor_' || substr(replace(new.id::text,'-',''),1,10);
  end if;
  n := left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''), u), 80);
  insert into public.profiles(id, username, display_name) values (new.id, u, n);
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'birth_date' where id=new.id;
  return new;
end $$;

select cron.schedule('lendo-provas', '30 6 * * *', $c$delete from app.evidence where created_at < now() - interval '6 months'$c$);
update auth.users set raw_user_meta_data = raw_user_meta_data - 'birth_date' where raw_user_meta_data ? 'birth_date';
