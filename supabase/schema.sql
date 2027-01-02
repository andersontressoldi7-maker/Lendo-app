-- Esquema aplicado no projeto Supabase "lendo"

create schema if not exists app;
grant usage on schema app to authenticated;
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 80),
  bio text check (char_length(bio) <= 280), avatar_url text,
  created_at timestamptz not null default now());
create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id), check (follower_id <> following_id));
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id));
create table public.books (
  id bigint generated always as identity primary key,
  external_id text unique, isbn_13 text unique,
  title text not null check (char_length(title) <= 300),
  author text not null default '' check (char_length(author) <= 200),
  cover_url text, total_pages int check (total_pages between 1 and 20000), published_year int,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now());
create table public.user_books (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  book_id bigint not null references public.books(id) on delete cascade,
  status text not null check (status in ('reading','want_to_read','read','dnf')),
  current_page int not null default 0 check (current_page >= 0),
  rating numeric(3,2) check (rating between 0 and 5),
  dnf_reason text check (char_length(dnf_reason) <= 200),
  mood_tags text[] not null default '{}',
  favorite_quote text check (char_length(favorite_quote) <= 400),
  started_at date, finished_at date,
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id));
create table public.shelves (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(), unique (user_id, name));
create table public.shelf_books (
  shelf_id bigint not null references public.shelves(id) on delete cascade,
  book_id bigint not null references public.books(id) on delete cascade,
  primary key (shelf_id, book_id));
create table public.reading_goals (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  year int not null, target_books int not null check (target_books between 1 and 2000),
  target_pages int check (target_pages > 0), primary key (user_id, year));
create table public.reading_log (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day date not null, pages int not null default 0 check (pages >= 0), primary key (user_id, day));
create table public.groups (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null default 'club' check (kind in ('club','marathon')),
  name text not null check (char_length(name) between 1 and 100),
  description text check (char_length(description) <= 400), cover_url text,
  current_book_id bigint references public.books(id) on delete set null,
  goal_text text check (char_length(goal_text) <= 160), goal_due date, ends_at date,
  is_closed boolean not null default false,
  allow_cross_post boolean not null default true,
  members_count int not null default 0,
  created_at timestamptz not null default now());
create table public.group_invites (
  group_id bigint primary key references public.groups(id) on delete cascade,
  code text not null unique, expires_at timestamptz not null);
create table public.group_members (
  group_id bigint not null references public.groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','moderator','member')),
  is_muted boolean not null default false,
  joined_at timestamptz not null default now(), primary key (group_id, user_id));
create table public.group_books (
  group_id bigint not null references public.groups(id) on delete cascade,
  book_id bigint not null references public.books(id) on delete cascade,
  read_at date not null default current_date, primary key (group_id, book_id));
create table public.channels (
  id bigint generated always as identity primary key,
  group_id bigint not null references public.groups(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(), unique (group_id, name));
create table public.messages (
  id bigint generated always as identity primary key,
  channel_id bigint not null references public.channels(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 600),
  created_at timestamptz not null default now());
create table public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  group_id bigint references public.groups(id) on delete cascade,
  book_id bigint references public.books(id) on delete set null,
  parent_post_id bigint references public.posts(id) on delete cascade,
  repost_of bigint references public.posts(id) on delete cascade,
  type text not null default 'reaction' check (type in ('reaction','quote','review','milestone','poll','author')),
  content text not null default '' check (char_length(content) <= 2000),
  media_url text, page_number int check (page_number >= 0),
  has_spoiler boolean not null default false,
  share_globally boolean not null default false,
  likes_count int not null default 0, replies_count int not null default 0,
  reposts_count int not null default 0, is_hidden boolean not null default false,
  created_at timestamptz not null default now());
create index on public.posts (created_at desc, id desc);
create index on public.posts (group_id, created_at desc, id desc);
create index on public.posts (user_id, created_at desc, id desc);
create index on public.posts (parent_post_id, created_at);
create unique index posts_one_repost on public.posts (user_id, repost_of) where repost_of is not null;
create table public.post_likes (
  post_id bigint not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (post_id, user_id));
create table public.poll_options (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  book_id bigint references public.books(id) on delete set null);
create table public.poll_votes (
  post_id bigint not null references public.posts(id) on delete cascade,
  option_id bigint not null references public.poll_options(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (post_id, user_id));
create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  post_id bigint references public.posts(id) on delete cascade,
  message_id bigint references public.messages(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 300),
  created_at timestamptz not null default now(),
  unique (reporter_id, post_id), unique (reporter_id, message_id),
  check (num_nonnulls(post_id, message_id) = 1));
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('follow','like','reply','repost')),
  post_id bigint references public.posts(id) on delete cascade,
  read_at timestamptz, created_at timestamptz not null default now());
create index on public.notifications (user_id, created_at desc);

create function app.blocked(other uuid) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.blocks where (blocker_id=auth.uid() and blocked_id=other) or (blocker_id=other and blocked_id=auth.uid())) $$;
create function app.role_in(gid bigint) returns text language sql stable security definer set search_path='' as
$$ select role from public.group_members where group_id=gid and user_id=auth.uid() $$;
create function app.can_see_group(gid bigint) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.groups g where g.id=gid and (not g.is_closed or g.owner_id=auth.uid() or app.role_in(g.id) is not null)) $$;
create function app.can_see_post(pid bigint) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.posts p where p.id=pid and (p.user_id=auth.uid() or (not p.is_hidden and not app.blocked(p.user_id))) and (p.group_id is null or app.can_see_group(p.group_id))) $$;
grant execute on all functions in schema app to authenticated;

create function app.new_user() returns trigger language plpgsql security definer set search_path='' as $$
declare u text; n text;
begin
  u := lower(coalesce(new.raw_user_meta_data->>'username',''));
  if u !~ '^[a-z0-9_.]{3,30}$' or exists(select 1 from public.profiles where username=u) then
    u := 'leitor_' || substr(replace(new.id::text,'-',''),1,10);
  end if;
  n := left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''), u), 80);
  insert into public.profiles(id, username, display_name) values (new.id, u, n);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function app.new_user();

create function app.group_created() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.group_members(group_id,user_id,role) values (new.id,new.owner_id,'admin');
  insert into public.channels(group_id,name) values (new.id,'Discussão geral'),(new.id,'Teorias'),(new.id,'Memes do livro');
  return new;
end $$;
create trigger group_created after insert on public.groups for each row execute function app.group_created();

create function app.group_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then new.members_count := 0;
  else
    if new.current_book_id is distinct from old.current_book_id and old.current_book_id is not null then
      insert into public.group_books(group_id,book_id) values (old.id,old.current_book_id) on conflict do nothing;
    end if;
    if pg_trigger_depth() = 1 then new.members_count := old.members_count; new.owner_id := old.owner_id; end if;
  end if;
  return new;
end $$;
create trigger group_guard before insert or update on public.groups for each row execute function app.group_guard();

create function app.count_members() returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.groups set members_count = (select count(*) from public.group_members where group_id=coalesce(new.group_id,old.group_id))
  where id=coalesce(new.group_id,old.group_id);
  return null;
end $$;
create trigger count_members after insert or delete on public.group_members for each row execute function app.count_members();

create function app.post_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.posts; g public.groups; per_minute int;
begin
  per_minute := 3;
  if new.parent_post_id is not null then per_minute := 10; end if;
  if (select count(*) from public.posts where user_id=new.user_id and created_at > now()-interval '1 minute') >= per_minute
    then raise exception 'Você está postando rápido demais. Espere um minuto.'; end if;
  if (select count(*) from public.posts where user_id=new.user_id and created_at > now()-interval '1 hour') >= 30
    then raise exception 'Limite de 30 publicações por hora.'; end if;
  new.likes_count:=0; new.replies_count:=0; new.reposts_count:=0; new.is_hidden:=false; new.created_at:=now();
  if new.parent_post_id is not null then
    select * into p from public.posts where id=new.parent_post_id;
    if not app.can_see_post(p.id) then raise exception 'Publicação indisponível'; end if;
    new.group_id := p.group_id; new.share_globally := false; new.repost_of := null;
  end if;
  if new.repost_of is not null then
    select * into p from public.posts where id=new.repost_of;
    if not app.can_see_post(p.id) or exists(select 1 from public.groups where id=p.group_id and is_closed)
      then raise exception 'Essa publicação não pode ser repostada'; end if;
    new.group_id := null;
  end if;
  if new.group_id is not null then
    select * into g from public.groups where id=new.group_id;
    if g.is_closed or not g.allow_cross_post then new.share_globally := false; end if;
  end if;
  if new.repost_of is null and new.content = '' and new.media_url is null then raise exception 'Escreva algo ou adicione uma foto'; end if;
  return new;
end $$;
create trigger post_guard before insert on public.posts for each row execute function app.post_guard();

create function app.after_post() returns trigger language plpgsql security definer set search_path='' as $$
declare r public.posts; owner uuid; d int;
begin
  if tg_op='INSERT' then r := new; d := 1; else r := old; d := -1; end if;
  if r.parent_post_id is not null then
    update public.posts set replies_count = replies_count + d where id=r.parent_post_id returning user_id into owner;
    if tg_op='INSERT' and owner <> r.user_id then insert into public.notifications(user_id,actor_id,kind,post_id) values (owner,r.user_id,'reply',r.parent_post_id); end if;
  end if;
  if r.repost_of is not null then
    update public.posts set reposts_count = reposts_count + d where id=r.repost_of returning user_id into owner;
    if tg_op='INSERT' and owner <> r.user_id then insert into public.notifications(user_id,actor_id,kind,post_id) values (owner,r.user_id,'repost',r.repost_of); end if;
  end if;
  return null;
end $$;
create trigger after_post after insert or delete on public.posts for each row execute function app.after_post();

create function app.after_like() returns trigger language plpgsql security definer set search_path='' as $$
declare owner uuid;
begin
  if tg_op='INSERT' then
    update public.posts set likes_count=likes_count+1 where id=new.post_id returning user_id into owner;
    if owner <> new.user_id and not exists(select 1 from public.notifications where actor_id=new.user_id and post_id=new.post_id and kind='like')
      then insert into public.notifications(user_id,actor_id,kind,post_id) values (owner,new.user_id,'like',new.post_id); end if;
  else update public.posts set likes_count=likes_count-1 where id=old.post_id; end if;
  return null;
end $$;
create trigger after_like after insert or delete on public.post_likes for each row execute function app.after_like();

create function app.after_follow() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.notifications where actor_id=new.follower_id and user_id=new.following_id and kind='follow')
    then insert into public.notifications(user_id,actor_id,kind) values (new.following_id,new.follower_id,'follow'); end if;
  return null;
end $$;
create trigger after_follow after insert on public.follows for each row execute function app.after_follow();

create function app.after_block() returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from public.follows where (follower_id=new.blocker_id and following_id=new.blocked_id) or (follower_id=new.blocked_id and following_id=new.blocker_id);
  return null;
end $$;
create trigger after_block after insert on public.blocks for each row execute function app.after_block();

create function app.after_report() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.post_id is not null and (select count(*) from public.reports where post_id=new.post_id) >= 5
    then update public.posts set is_hidden=true where id=new.post_id; end if;
  return null;
end $$;
create trigger after_report after insert on public.reports for each row execute function app.after_report();

create function public.join_group(invite text) returns bigint language plpgsql security definer set search_path='' as $$
declare gid bigint;
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  select group_id into gid from public.group_invites where code=upper(trim(invite)) and expires_at>now();
  if gid is null then raise exception 'Convite inválido ou vencido'; end if;
  insert into public.group_members(group_id,user_id) values (gid,auth.uid()) on conflict do nothing;
  return gid;
end $$;
create function public.create_invite(gid bigint) returns text language plpgsql security definer set search_path='' as $$
declare c text := upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)); my_role text;
begin
  my_role := app.role_in(gid);
  if my_role is null then raise exception 'Só membros podem convidar'; end if;
  if my_role='member' and exists(select 1 from public.groups where id=gid and is_closed) then raise exception 'Só a moderação convida em grupo fechado'; end if;
  insert into public.group_invites(group_id,code,expires_at) values (gid,c,now()+interval '7 days')
  on conflict (group_id) do update set code=excluded.code, expires_at=excluded.expires_at;
  return c;
end $$;
create function public.group_progress(gid bigint) returns int language sql stable security definer set search_path='' as $$
  select coalesce(round(avg(case when ub.status='read' then 100 else least(100, coalesce(ub.current_page,0)*100.0/nullif(b.total_pages,0)) end)),0)::int
  from public.group_members m join public.groups g on g.id=m.group_id
  left join public.books b on b.id=g.current_book_id
  left join public.user_books ub on ub.user_id=m.user_id and ub.book_id=g.current_book_id
  where m.group_id=gid and app.can_see_group(gid)
$$;
create function public.delete_my_account() returns void language sql security definer set search_path='' as
$$ delete from auth.users where id = auth.uid() $$;
revoke execute on function public.join_group(text), public.create_invite(bigint), public.group_progress(bigint), public.delete_my_account() from public, anon;
grant execute on function public.join_group(text), public.create_invite(bigint), public.group_progress(bigint), public.delete_my_account() to authenticated;

do $$ declare t text; begin
  foreach t in array array['profiles','follows','blocks','books','user_books','shelves','shelf_books','reading_goals','reading_log','groups','group_invites','group_members','group_books','channels','messages','posts','post_likes','poll_options','poll_votes','reports','notifications']
  loop execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon', t); end loop;
end $$;

create policy r on public.profiles for select to authenticated using (true);
create policy u on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy r on public.follows for select to authenticated using (true);
create policy i on public.follows for insert to authenticated with check (follower_id=auth.uid() and not app.blocked(following_id));
create policy d on public.follows for delete to authenticated using (follower_id=auth.uid());
create policy a on public.blocks for all to authenticated using (blocker_id=auth.uid()) with check (blocker_id=auth.uid());
create policy r on public.books for select to authenticated using (true);
create policy i on public.books for insert to authenticated with check (created_by=auth.uid());
create policy r on public.user_books for select to authenticated using (user_id=auth.uid() or not app.blocked(user_id));
create policy i on public.user_books for insert to authenticated with check (user_id=auth.uid());
create policy u on public.user_books for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy d on public.user_books for delete to authenticated using (user_id=auth.uid());
create policy r on public.shelves for select to authenticated using (user_id=auth.uid() or not app.blocked(user_id));
create policy w on public.shelves for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy r on public.shelf_books for select to authenticated using (exists(select 1 from public.shelves s where s.id=shelf_id));
create policy w on public.shelf_books for all to authenticated using (exists(select 1 from public.shelves s where s.id=shelf_id and s.user_id=auth.uid())) with check (exists(select 1 from public.shelves s where s.id=shelf_id and s.user_id=auth.uid()));
create policy a on public.reading_goals for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy a on public.reading_log for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy r on public.groups for select to authenticated using (not is_closed or owner_id=auth.uid() or app.role_in(id) is not null);
create policy i on public.groups for insert to authenticated with check (owner_id=auth.uid());
create policy u on public.groups for update to authenticated using (app.role_in(id) in ('admin','moderator')) with check (app.role_in(id) in ('admin','moderator'));
create policy d on public.groups for delete to authenticated using (owner_id=auth.uid());
create policy r on public.group_invites for select to authenticated using (app.role_in(group_id) in ('admin','moderator'));
create policy r on public.group_members for select to authenticated using (app.can_see_group(group_id));
create policy i on public.group_members for insert to authenticated with check (user_id=auth.uid() and role='member' and not is_muted and exists(select 1 from public.groups g where g.id=group_id and not g.is_closed));
create policy u on public.group_members for update to authenticated using (app.role_in(group_id)='admin') with check (app.role_in(group_id)='admin');
create policy d on public.group_members for delete to authenticated using (user_id=auth.uid() or app.role_in(group_id)='admin');
create policy r on public.group_books for select to authenticated using (app.can_see_group(group_id));
create policy w on public.group_books for all to authenticated using (app.role_in(group_id) in ('admin','moderator')) with check (app.role_in(group_id) in ('admin','moderator'));
create policy r on public.channels for select to authenticated using (app.can_see_group(group_id));
create policy w on public.channels for all to authenticated using (app.role_in(group_id) in ('admin','moderator')) with check (app.role_in(group_id) in ('admin','moderator'));
create policy r on public.messages for select to authenticated using (not app.blocked(user_id) and exists(select 1 from public.channels c where c.id=channel_id and app.role_in(c.group_id) is not null));
create policy i on public.messages for insert to authenticated with check (user_id=auth.uid() and exists(select 1 from public.channels c join public.group_members m on m.group_id=c.group_id and m.user_id=auth.uid() where c.id=channel_id and not m.is_muted));
create policy d on public.messages for delete to authenticated using (user_id=auth.uid() or exists(select 1 from public.channels c where c.id=channel_id and app.role_in(c.group_id) in ('admin','moderator')));
create policy r on public.posts for select to authenticated using ((user_id=auth.uid() or (not is_hidden and not app.blocked(user_id))) and (group_id is null or app.can_see_group(group_id)));
create policy i on public.posts for insert to authenticated with check (user_id=auth.uid() and (group_id is null or exists(select 1 from public.group_members m where m.group_id=posts.group_id and m.user_id=auth.uid() and not m.is_muted)));
create policy d on public.posts for delete to authenticated using (user_id=auth.uid() or app.role_in(group_id) in ('admin','moderator'));
create policy r on public.post_likes for select to authenticated using (app.can_see_post(post_id));
create policy i on public.post_likes for insert to authenticated with check (user_id=auth.uid() and app.can_see_post(post_id));
create policy d on public.post_likes for delete to authenticated using (user_id=auth.uid());
create policy r on public.poll_options for select to authenticated using (app.can_see_post(post_id));
create policy i on public.poll_options for insert to authenticated with check (exists(select 1 from public.posts p where p.id=post_id and p.user_id=auth.uid()));
create policy r on public.poll_votes for select to authenticated using (app.can_see_post(post_id));
create policy i on public.poll_votes for insert to authenticated with check (user_id=auth.uid() and app.can_see_post(post_id) and exists(select 1 from public.poll_options o where o.id=option_id and o.post_id=poll_votes.post_id));
create policy u on public.poll_votes for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and exists(select 1 from public.poll_options o where o.id=option_id and o.post_id=poll_votes.post_id));
create policy i on public.reports for insert to authenticated with check (reporter_id=auth.uid() and (post_id is null or app.can_see_post(post_id)) and (message_id is null or exists(select 1 from public.messages m where m.id=message_id)));
create policy r on public.notifications for select to authenticated using (user_id=auth.uid() and not app.blocked(actor_id));
create policy u on public.notifications for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('media','media',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy media_insert on storage.objects for insert to authenticated with check (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy media_select on storage.objects for select to authenticated using (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy media_delete on storage.objects for delete to authenticated using (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
alter publication supabase_realtime add table public.messages, public.notifications;
;

-- 2ª migração: group_sanctions_and_invite_reuse (removido não volta, silêncio persiste, dono protegido, convite reaproveitado)

create table public.group_sanctions (
  group_id bigint not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  muted boolean not null default false, banned boolean not null default false,
  primary key (group_id, user_id));
alter table public.group_sanctions enable row level security;
revoke all on public.group_sanctions from anon, authenticated;

create function app.member_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare s public.group_sanctions; owner uuid; r public.group_members;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if tg_op = 'INSERT' then
    select * into s from public.group_sanctions where group_id=r.group_id and user_id=r.user_id;
    if s.banned then raise exception 'Você foi removido deste grupo'; end if;
    if s.muted then new.is_muted := true; end if;
    return new;
  end if;
  if pg_trigger_depth() > 1 then return r; end if;
  select owner_id into owner from public.groups where id=r.group_id;
  if tg_op = 'UPDATE' then
    if r.user_id = owner and (new.role <> 'admin' or new.is_muted) then raise exception 'O dono do grupo não pode ser alterado'; end if;
    insert into public.group_sanctions(group_id,user_id,muted) values (r.group_id,r.user_id,new.is_muted)
      on conflict (group_id,user_id) do update set muted=excluded.muted;
    return new;
  end if;
  if r.user_id = owner then raise exception 'O dono não pode sair; apague o grupo'; end if;
  if auth.uid() is distinct from r.user_id then
    insert into public.group_sanctions(group_id,user_id,banned) values (r.group_id,r.user_id,true)
      on conflict (group_id,user_id) do update set banned=true;
  end if;
  return old;
end $$;
create trigger member_guard before insert or update or delete on public.group_members for each row execute function app.member_guard();

create or replace function public.create_invite(gid bigint) returns text language plpgsql security definer set search_path='' as $$
declare c text; my_role text;
begin
  my_role := app.role_in(gid);
  if my_role is null then raise exception 'Só membros podem convidar'; end if;
  if my_role='member' and exists(select 1 from public.groups where id=gid and is_closed) then raise exception 'Só a moderação convida em grupo fechado'; end if;
  select code into c from public.group_invites where group_id=gid and expires_at > now() + interval '1 day';
  if c is not null then return c; end if;
  c := upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.group_invites(group_id,code,expires_at) values (gid,c,now()+interval '7 days')
  on conflict (group_id) do update set code=excluded.code, expires_at=excluded.expires_at;
  return c;
end $$;
;

-- 3ª migração: muted_rejoin_and_crosspost_repost
alter policy i on public.group_members with check (user_id=auth.uid() and role='member' and exists(select 1 from public.groups g where g.id=group_id and not g.is_closed));
create function app.repost_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.repost_of is not null and exists(select 1 from public.posts p join public.groups g on g.id=p.group_id where p.id=new.repost_of and (g.is_closed or not g.allow_cross_post))
    then raise exception 'Essa publicação não pode ser repostada'; end if;
  return new;
end $$;
create trigger repost_guard before insert on public.posts for each row execute function app.repost_guard();

-- 4ª migração: bug_hunt_fixes

revoke update on public.group_members from authenticated;
grant update (role, is_muted) on public.group_members to authenticated;
revoke insert on public.group_members from authenticated;
grant insert (group_id, user_id) on public.group_members to authenticated;
revoke insert on public.messages from authenticated;
grant insert (channel_id, content) on public.messages to authenticated;

alter policy r on public.posts using (user_id=auth.uid() or ((app.role_in(group_id) in ('admin','moderator') or (not is_hidden and not app.blocked(user_id))) and (group_id is null or app.can_see_group(group_id))));
alter policy r on public.messages using (user_id=auth.uid() or exists(select 1 from public.channels c where c.id=channel_id and app.role_in(c.group_id) is not null and (not app.blocked(messages.user_id) or app.role_in(c.group_id) in ('admin','moderator'))));

create function app.message_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if (select count(*) from public.messages where user_id=new.user_id and created_at>now()-interval '1 minute')>=20
    then raise exception 'Você está enviando rápido demais. Espere um minuto.'; end if;
  new.created_at := now(); return new;
end $$;
create trigger message_guard before insert on public.messages for each row execute function app.message_guard();

create or replace function app.post_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.posts; g public.groups; per_minute int;
begin
  per_minute := 3;
  if new.parent_post_id is not null then per_minute := 10; end if;
  if (select count(*) from public.posts where user_id=new.user_id and created_at > now()-interval '1 minute' and (parent_post_id is null) = (new.parent_post_id is null)) >= per_minute
    then raise exception 'Você está postando rápido demais. Espere um minuto.'; end if;
  if (select count(*) from public.posts where user_id=new.user_id and created_at > now()-interval '1 hour') >= 60
    then raise exception 'Limite de publicações por hora. Tente mais tarde.'; end if;
  new.likes_count:=0; new.replies_count:=0; new.reposts_count:=0; new.is_hidden:=false; new.created_at:=now();
  if new.parent_post_id is not null then
    select * into p from public.posts where id=new.parent_post_id;
    if not app.can_see_post(p.id) then raise exception 'Publicação indisponível'; end if;
    new.group_id := p.group_id; new.share_globally := false; new.repost_of := null;
  end if;
  if new.repost_of is not null then
    select * into p from public.posts where id=new.repost_of;
    if not app.can_see_post(p.id) or exists(select 1 from public.groups where id=p.group_id and is_closed)
      then raise exception 'Essa publicação não pode ser repostada'; end if;
    new.group_id := null;
  end if;
  if new.group_id is not null then
    select * into g from public.groups where id=new.group_id;
    if g.is_closed or not g.allow_cross_post then new.share_globally := false; end if;
  end if;
  if new.repost_of is null and new.content = '' and new.media_url is null then raise exception 'Escreva algo ou adicione uma foto'; end if;
  return new;
end $$;

create function app.option_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.posts where id=new.post_id and type='poll' and created_at>now()-interval '1 minute')
     or (select count(*) from public.poll_options where post_id=new.post_id)>=4
    then raise exception 'Opção de enquete inválida'; end if;
  return new;
end $$;
create trigger option_guard before insert on public.poll_options for each row execute function app.option_guard();

alter table public.profiles add constraint avatar_from_storage check (avatar_url is null or avatar_url like 'https://asxqattaemdmponblgxn.supabase.co/storage/v1/object/public/media/'||id||'/%');
alter table public.posts add constraint media_from_storage check (media_url is null or media_url like 'https://asxqattaemdmponblgxn.supabase.co/storage/v1/object/public/media/'||user_id||'/%');
alter table public.groups add constraint cover_from_storage check (cover_url is null or cover_url like 'https://asxqattaemdmponblgxn.supabase.co/storage/v1/object/public/media/%');
alter table public.books add constraint cover_known_source check (cover_url is null or cover_url ~ '^https://(books\.google\.com|books\.google\.com\.br|covers\.openlibrary\.org)/');

create or replace function public.group_progress(gid bigint) returns int language sql stable security definer set search_path='' as $$
  select coalesce(round(avg(case when ub.status='read' then 100 when b.total_pages is null then 0 else least(100, coalesce(ub.current_page,0)*100.0/b.total_pages) end)),0)::int
  from public.group_members m join public.groups g on g.id=m.group_id
  left join public.books b on b.id=g.current_book_id
  left join public.user_books ub on ub.user_id=m.user_id and ub.book_id=g.current_book_id
  where m.group_id=gid and app.can_see_group(gid)
$$;
alter table public.group_books alter column read_at set default (now() at time zone 'America/Sao_Paulo')::date;

create or replace function app.group_created() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.group_members(group_id,user_id,role) values (new.id,new.owner_id,'admin');
  insert into public.channels(group_id,name) values (new.id,'Discussão geral'),(new.id,'Capítulos 1 a 5'),(new.id,'Teorias'),(new.id,'Memes do livro');
  return new;
end $$;

create function app.privacy_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if (new.is_closed is distinct from old.is_closed or new.kind is distinct from old.kind) and app.role_in(old.id) is distinct from 'admin'
    then raise exception 'Só a administração muda a privacidade do grupo'; end if;
  return new;
end $$;
create trigger privacy_guard before update on public.groups for each row execute function app.privacy_guard();

create function public.username_free(u text) returns boolean language sql stable security definer set search_path='' as
$$ select not exists(select 1 from public.profiles where username=lower(u)) $$;
revoke execute on function public.username_free(text) from public;
grant execute on function public.username_free(text) to anon, authenticated;
;


-- migração 5: admin_review_and_user_reports

alter table public.reports add column reported_user_id uuid references public.profiles(id) on delete cascade;
alter table public.reports drop constraint reports_check;
alter table public.reports add constraint reports_one_target check (num_nonnulls(post_id, message_id, reported_user_id) = 1);
alter table public.reports add constraint reports_user_once unique (reporter_id, reported_user_id);

create table app.admins (user_id uuid primary key references public.profiles(id) on delete cascade);

create function public.is_admin() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from app.admins where user_id=auth.uid()) $$;

create function public.admin_reports() returns table (kind text, target text, author_id uuid, author text, content text, media_url text, reasons text, total int, last_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'Acesso restrito'; end if;
  return query
  select case when r.post_id is not null then 'post' when r.message_id is not null then 'message' else 'user' end,
         coalesce(r.post_id::text, r.message_id::text, r.reported_user_id::text),
         u.id, u.username, coalesce(p.content, m.content, u.bio, ''), coalesce(p.media_url, case when r.reported_user_id is not null then u.avatar_url end),
         string_agg(distinct r.reason, ' | '), count(*)::int, max(r.created_at)
  from public.reports r
  left join public.posts p on p.id=r.post_id
  left join public.messages m on m.id=r.message_id
  join public.profiles u on u.id=coalesce(p.user_id, m.user_id, r.reported_user_id)
  group by r.post_id, r.message_id, r.reported_user_id, u.id, u.username, u.bio, u.avatar_url, p.content, m.content, p.media_url
  order by max(r.created_at) desc limit 100;
end $$;

create function public.admin_moderate(kind text, target text, remove boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'Acesso restrito'; end if;
  if kind='post' then
    if remove then delete from public.posts where id=target::bigint;
    else delete from public.reports where post_id=target::bigint; update public.posts set is_hidden=false where id=target::bigint; end if;
  elsif kind='message' then
    if remove then delete from public.messages where id=target::bigint;
    else delete from public.reports where message_id=target::bigint; end if;
  elsif kind='user' then
    if remove then
      if exists(select 1 from app.admins where user_id=target::uuid) then raise exception 'Essa conta é de administração'; end if;
      delete from auth.users where id=target::uuid;
    else delete from public.reports where reported_user_id=target::uuid; end if;
  end if;
end $$;

revoke execute on function public.is_admin(), public.admin_reports(), public.admin_moderate(text,text,boolean) from public, anon;
grant execute on function public.is_admin(), public.admin_reports(), public.admin_moderate(text,text,boolean) to authenticated;

-- migração 6: edit_posts_and_saved_posts
alter table public.posts add column edited_at timestamptz;
revoke update on public.posts from anon, authenticated;
grant update (content, has_spoiler, page_number) on public.posts to authenticated;
create policy u on public.posts for update to authenticated
  using (user_id=auth.uid() and repost_of is null)
  with check (user_id=auth.uid() and repost_of is null and (group_id is null or exists(select 1 from public.group_members m where m.group_id=posts.group_id and m.user_id=auth.uid() and not m.is_muted)));

create function app.post_edit_guard() returns trigger language plpgsql set search_path='' as $$
begin
  if new.content is distinct from old.content or new.has_spoiler is distinct from old.has_spoiler or new.page_number is distinct from old.page_number then
    if new.content = '' and new.media_url is null then raise exception 'Escreva algo antes de salvar'; end if;
    new.edited_at := now();
  end if;
  return new;
end $$;
create trigger post_edit_guard before update of content, has_spoiler, page_number on public.posts for each row execute function app.post_edit_guard();

create table public.post_saves (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  post_id bigint not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id));
create index on public.post_saves (user_id, created_at desc, post_id desc);
create index on public.post_saves (post_id);
alter table public.post_saves enable row level security;
create policy r on public.post_saves for select to authenticated using (user_id=auth.uid());
create policy i on public.post_saves for insert to authenticated with check (user_id=auth.uid() and app.can_see_post(post_id));
create policy d on public.post_saves for delete to authenticated using (user_id=auth.uid());
revoke all on public.post_saves from anon, authenticated;
grant select, delete on public.post_saves to authenticated;
grant insert (post_id) on public.post_saves to authenticated;

-- migração 7: direct_messages
create table public.direct_messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) <= 600 and char_length(btrim(content, E' \t\r\n')) >= 1),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id));
create index on public.direct_messages (sender_id, recipient_id, created_at desc, id desc);
create index on public.direct_messages (recipient_id, sender_id, created_at desc, id desc);
create index on public.direct_messages (recipient_id) where read_at is null;

create function app.can_dm(other uuid) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.follows where follower_id=auth.uid() and following_id=other)
      and exists(select 1 from public.follows where follower_id=other and following_id=auth.uid())
      and not app.blocked(other) $$;
grant execute on function app.can_dm(uuid) to authenticated;

-- Contador separado: apagar mensagens não zera o limite de envio.
create table app.dm_rate (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  since timestamptz not null, n int not null);
alter table app.dm_rate enable row level security;

create function app.dm_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare total int;
begin
  insert into app.dm_rate as r (user_id, since, n) values (new.sender_id, now(), 1)
  on conflict (user_id) do update set
    since = case when r.since > now()-interval '1 minute' then r.since else now() end,
    n = case when r.since > now()-interval '1 minute' then r.n+1 else 1 end
  returning n into total;
  if total > 30 then raise exception 'Você está enviando rápido demais. Espere um minuto.'; end if;
  new.created_at := now(); new.read_at := null;
  return new;
end $$;
create trigger dm_guard before insert on public.direct_messages for each row execute function app.dm_guard();

alter table public.direct_messages enable row level security;
revoke all on public.direct_messages from anon, authenticated;
grant select, delete on public.direct_messages to authenticated;
grant insert (recipient_id, content) on public.direct_messages to authenticated;
grant update (read_at) on public.direct_messages to authenticated;
create policy r on public.direct_messages for select to authenticated using (sender_id=auth.uid() or recipient_id=auth.uid());
create policy i on public.direct_messages for insert to authenticated with check (sender_id=auth.uid() and app.can_dm(recipient_id));
create policy u on public.direct_messages for update to authenticated using (recipient_id=auth.uid()) with check (recipient_id=auth.uid());
create policy d on public.direct_messages for delete to authenticated using (sender_id=auth.uid());

create function public.can_dm(other uuid) returns boolean language sql stable set search_path='' as
$$ select app.can_dm(other) $$;

create function public.dm_contacts(term text default '') returns table (id uuid, username text, display_name text, avatar_url text)
language sql stable set search_path='' as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.follows f join public.profiles p on p.id=f.following_id
  where f.follower_id=auth.uid() and app.can_dm(p.id)
    and (term='' or strpos(lower(p.display_name), lower(term))>0 or strpos(p.username, lower(term))>0)
  order by lower(p.display_name), p.id limit 50
$$;

create function public.dm_conversations(max_rows int default 30) returns table
  (other_id uuid, username text, display_name text, avatar_url text, content text, created_at timestamptz, mine boolean, unread int)
language sql stable set search_path='' as $$
  with m as (
    select d.*, case when d.sender_id=auth.uid() then d.recipient_id else d.sender_id end as other
    from public.direct_messages d where d.sender_id=auth.uid() or d.recipient_id=auth.uid()),
  last as (select distinct on (other) other, id, content, created_at, sender_id from m order by other, created_at desc, id desc),
  u as (select other, count(*)::int as n from m where recipient_id=auth.uid() and read_at is null group by other)
  select p.id, p.username, p.display_name, p.avatar_url, l.content, l.created_at, l.sender_id=auth.uid(), coalesce(u.n,0)
  from last l join public.profiles p on p.id=l.other left join u on u.other=l.other
  order by l.created_at desc, l.id desc limit least(greatest(max_rows,1),500)
$$;
revoke execute on function public.can_dm(uuid), public.dm_contacts(text), public.dm_conversations(int) from public, anon;
grant execute on function public.can_dm(uuid), public.dm_contacts(text), public.dm_conversations(int) to authenticated;

alter publication supabase_realtime add table public.direct_messages;

-- Migração 8: denúncia de mensagem privada
-- Denúncia de mensagem privada: só quem recebeu pode denunciar.
alter table public.reports add column dm_id bigint references public.direct_messages(id) on delete cascade;
alter table public.reports drop constraint reports_one_target,
  add constraint reports_one_target check (num_nonnulls(post_id, message_id, reported_user_id, dm_id) = 1);
alter table public.reports add constraint reports_dm_once unique (reporter_id, dm_id);
create index on public.reports (dm_id);
alter policy i on public.reports with check (reporter_id=auth.uid() and (post_id is null or app.can_see_post(post_id))
  and (message_id is null or exists(select 1 from public.messages m where m.id=message_id))
  and (dm_id is null or exists(select 1 from public.direct_messages d where d.id=dm_id and d.recipient_id=auth.uid())));

create or replace function public.admin_reports() returns table (kind text, target text, author_id uuid, author text, content text, media_url text, reasons text, total int, last_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'Acesso restrito'; end if;
  return query
  select case when r.post_id is not null then 'post' when r.message_id is not null then 'message' when r.dm_id is not null then 'dm' else 'user' end,
         coalesce(r.post_id::text, r.message_id::text, r.dm_id::text, r.reported_user_id::text),
         u.id, u.username, coalesce(p.content, m.content, d.content, u.bio, ''), coalesce(p.media_url, case when r.reported_user_id is not null then u.avatar_url end),
         string_agg(distinct r.reason, ' | '), count(*)::int, max(r.created_at)
  from public.reports r
  left join public.posts p on p.id=r.post_id
  left join public.messages m on m.id=r.message_id
  left join public.direct_messages d on d.id=r.dm_id
  join public.profiles u on u.id=coalesce(p.user_id, m.user_id, d.sender_id, r.reported_user_id)
  group by r.post_id, r.message_id, r.dm_id, r.reported_user_id, u.id, u.username, u.bio, u.avatar_url, p.content, m.content, d.content, p.media_url
  order by max(r.created_at) desc limit 100;
end $$;

create or replace function public.admin_moderate(kind text, target text, remove boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'Acesso restrito'; end if;
  if kind='post' then
    if remove then delete from public.posts where id=target::bigint;
    else delete from public.reports where post_id=target::bigint; update public.posts set is_hidden=false where id=target::bigint; end if;
  elsif kind='message' then
    if remove then delete from public.messages where id=target::bigint;
    else delete from public.reports where message_id=target::bigint; end if;
  elsif kind='dm' then
    -- Só mensagens denunciadas podem ser apagadas pela administração.
    if remove then delete from public.direct_messages d where d.id=target::bigint and exists(select 1 from public.reports r where r.dm_id=d.id);
    else delete from public.reports where dm_id=target::bigint; end if;
  elsif kind='user' then
    if remove then
      if exists(select 1 from app.admins where user_id=target::uuid) then raise exception 'Essa conta é de administração'; end if;
      delete from auth.users where id=target::uuid;
    else delete from public.reports where reported_user_id=target::uuid; end if;
  end if;
end $$;


-- Migração 9: calendário de leitura, metas e citações
alter table public.reading_log add column minutes int not null default 0 check (minutes between 0 and 1440);
create table public.reading_prefs (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  daily_pages int not null default 20 check (daily_pages between 0 and 2000),
  daily_minutes int not null default 15 check (daily_minutes between 0 and 1440),
  monthly_books int not null default 1 check (monthly_books between 0 and 200));
create table public.quotes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  book_id bigint not null references public.books(id) on delete cascade,
  content text not null check (char_length(content) <= 600 and char_length(btrim(content)) >= 1),
  page int check (page between 1 and 20000),
  created_at timestamptz not null default now());
create index on public.quotes (user_id, created_at desc);
create index on public.quotes (book_id);
alter table public.reading_prefs enable row level security;
alter table public.quotes enable row level security;
revoke all on public.reading_prefs, public.quotes from anon, authenticated;
grant select, insert, update on public.reading_prefs to authenticated;
grant select, delete on public.quotes to authenticated;
grant insert (book_id, content, page) on public.quotes to authenticated;
create policy a on public.reading_prefs for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy a on public.quotes for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

-- Migração 10: painel de administração, suporte, avisos, suspensão e e-mail
alter table app.admins add column is_owner boolean not null default false;
alter table public.reports add column category text not null default 'other'
  check (category in ('spam','harassment','hate','sexual','violence','child','fake','spoiler','other'));

-- Suspensão de contas
create table app.suspensions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  until timestamptz, reason text not null default '', created_at timestamptz not null default now());
alter table app.suspensions enable row level security;
create function app.suspended() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from app.suspensions where user_id=auth.uid() and (until is null or until>now())) $$;
create function app.block_suspended() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if app.suspended() then raise exception 'Sua conta está suspensa.'; end if;
  return new;
end $$;
grant execute on function app.suspended(), app.block_suspended() to authenticated;
-- Nas tabelas com contadores, só os campos editados por pessoas (senão a exclusão da própria conta falharia).
create trigger suspended before insert or update of content, has_spoiler, page_number on public.posts for each row execute function app.block_suspended();
create trigger suspended before insert on public.messages for each row execute function app.block_suspended();
create trigger suspended before insert on public.direct_messages for each row execute function app.block_suspended();
create trigger suspended before insert or update of name, description, cover_url, goal_text, is_closed on public.groups for each row execute function app.block_suspended();
create trigger suspended before insert on public.group_members for each row execute function app.block_suspended();
create trigger suspended before insert on public.follows for each row execute function app.block_suspended();
create trigger suspended before insert on public.post_likes for each row execute function app.block_suspended();
create trigger suspended before insert or update on public.poll_votes for each row execute function app.block_suspended();
create trigger suspended before insert or update on public.channels for each row execute function app.block_suspended();
create trigger suspended before update of username, display_name, bio, avatar_url on public.profiles for each row execute function app.block_suspended();
alter policy media_insert on storage.objects with check (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text and not app.suspended());

-- Uso do app (um registro por pessoa por dia)
create table app.activity (user_id uuid not null references public.profiles(id) on delete cascade, day date not null, primary key (user_id, day));
create index on app.activity (day);
alter table app.activity enable row level security;

create function public.my_status() returns jsonb language plpgsql security definer set search_path='' as $$
declare a record; s record;
begin
  if auth.uid() is null then return '{}'::jsonb; end if;
  insert into app.activity(user_id, day) select id, (now() at time zone 'America/Sao_Paulo')::date from public.profiles where id=auth.uid() on conflict do nothing;
  select is_owner into a from app.admins where user_id=auth.uid();
  select until, reason into s from app.suspensions where user_id=auth.uid() and (until is null or until>now());
  return jsonb_build_object('admin', exists(select 1 from app.admins where user_id=auth.uid()), 'owner', coalesce(a.is_owner,false),
    'suspended', app.suspended(), 'until', s.until, 'reason', s.reason);
end $$;

-- Suporte
create table public.support_tickets (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 1 and 100),
  status text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.support_messages (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.support_tickets(id) on delete cascade,
  from_admin boolean not null default false,
  content text not null check (char_length(content) <= 1000 and char_length(btrim(content)) >= 1),
  created_at timestamptz not null default now());
create index on public.support_tickets (user_id, updated_at desc);
create index on public.support_tickets (status, updated_at desc);
create index on public.support_messages (ticket_id, id);
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_tickets, public.support_messages from anon, authenticated;
grant select on public.support_tickets, public.support_messages to authenticated;
grant insert (subject) on public.support_tickets to authenticated;
grant insert (ticket_id, content) on public.support_messages to authenticated;
create policy r on public.support_tickets for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy i on public.support_tickets for insert to authenticated with check (user_id=auth.uid());
create policy r on public.support_messages for select to authenticated using (exists(select 1 from public.support_tickets t where t.id=ticket_id));
create policy i on public.support_messages for insert to authenticated with check (not from_admin and exists(select 1 from public.support_tickets t where t.id=ticket_id and t.user_id=auth.uid()));

-- Avisos para todos
create table public.announcements (
  id bigint generated always as identity primary key,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now());
alter table public.announcements enable row level security;
revoke all on public.announcements from anon, authenticated;
grant select on public.announcements to authenticated;
create policy r on public.announcements for select to authenticated using (true);

-- Registro do que a administração fez
create table app.admin_log (
  id bigint generated always as identity primary key,
  admin_name text not null, action text not null, target text not null default '', details text not null default '',
  created_at timestamptz not null default now());
alter table app.admin_log enable row level security;
create function app.log(action text, target text, details text default '') returns void language sql security definer set search_path='' as
$$ insert into app.admin_log(admin_name, action, target, details)
   select coalesce((select username from public.profiles where id=auth.uid()),'?'), $1, $2, left($3,300) $$;
create function app.require_admin() returns void language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'Acesso restrito'; end if;
end $$;

-- E-mail de aviso (só envia se o segredo resend_api_key existir no Vault; nunca leva conteúdo de mensagens)
create extension if not exists pg_net;
create table app.email_log (sent_at timestamptz not null default now());
alter table app.email_log enable row level security;
create function app.notify_email(subject text, body text) returns void language plpgsql security definer set search_path='' as $$
declare key text;
begin
  select decrypted_secret into key from vault.decrypted_secrets where name='resend_api_key';
  if key is null or (select count(*) from app.email_log where sent_at > now()-interval '1 hour') >= 30 then return; end if;
  insert into app.email_log default values;
  perform net.http_post(url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization','Bearer '||key,'Content-Type','application/json'),
    body := jsonb_build_object('from','Lendo <onboarding@resend.dev>','to',jsonb_build_array('lendoaplicativo@gmail.com'),'subject',subject,'text',body));
exception when others then raise warning 'aviso por e-mail falhou: %', sqlerrm;
end $$;
create function app.category_name(c text) returns text language sql immutable set search_path='' as
$$ select case c when 'spam' then 'Spam ou propaganda' when 'harassment' then 'Assédio ou bullying' when 'hate' then 'Discurso de ódio'
   when 'sexual' then 'Conteúdo sexual' when 'violence' then 'Violência ou ameaça' when 'child' then 'Risco a criança ou adolescente'
   when 'fake' then 'Perfil falso ou golpe' when 'spoiler' then 'Spoiler sem aviso' else 'Outro' end $$;
create function app.report_email() returns trigger language plpgsql security definer set search_path='' as $$
declare what text := case when new.post_id is not null then 'uma publicação' when new.message_id is not null then 'uma mensagem de grupo' when new.dm_id is not null then 'uma mensagem privada' else 'um usuário' end;
begin
  perform app.notify_email('Lendo: denúncia - '||app.category_name(new.category),
    'Nova denúncia sobre '||what||E'.\nMotivo: '||app.category_name(new.category)||E'\nDescrição: '||new.reason||
    E'\nDenunciado por: @'||coalesce((select username from public.profiles where id=new.reporter_id),'?')||
    E'\n\nAbra o Lendo, aba Admin, para analisar.');
  return null;
end $$;
create trigger report_email after insert on public.reports for each row execute function app.report_email();
create function app.support_message() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not new.from_admin then
    if (select count(*) from public.support_messages where ticket_id=new.ticket_id and created_at > now()-interval '1 minute') > 10
      then raise exception 'Espere um pouco antes de enviar mais mensagens.'; end if;
    update public.support_tickets set status='open', updated_at=now() where id=new.ticket_id;
    perform app.notify_email('Lendo: pedido de suporte', 'Há uma nova mensagem de suporte: '||
      coalesce((select subject from public.support_tickets where id=new.ticket_id),'')||E'\n\nAbra o Lendo, aba Admin, Suporte.');
  end if;
  return null;
end $$;
create trigger support_message after insert on public.support_messages for each row execute function app.support_message();

-- Denúncias
drop function public.admin_reports();
create function public.admin_reports() returns table (kind text, target text, author_id uuid, author text, content text, media_url text, reasons text, total int, last_at timestamptz, urgent boolean, suspended boolean)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_admin();
  return query
  select case when r.post_id is not null then 'post' when r.message_id is not null then 'message' when r.dm_id is not null then 'dm' else 'user' end,
         coalesce(r.post_id::text, r.message_id::text, r.dm_id::text, r.reported_user_id::text),
         u.id, u.username, coalesce(p.content, m.content, d.content, u.bio, ''), coalesce(p.media_url, case when r.reported_user_id is not null then u.avatar_url end),
         string_agg(app.category_name(r.category)||': '||r.reason, E'\n' order by r.created_at), count(*)::int, max(r.created_at),
         bool_or(r.category in ('child','violence')),
         exists(select 1 from app.suspensions s where s.user_id=u.id and (s.until is null or s.until>now()))
  from public.reports r
  left join public.posts p on p.id=r.post_id
  left join public.messages m on m.id=r.message_id
  left join public.direct_messages d on d.id=r.dm_id
  join public.profiles u on u.id=coalesce(p.user_id, m.user_id, d.sender_id, r.reported_user_id)
  group by r.post_id, r.message_id, r.dm_id, r.reported_user_id, u.id, u.username, u.bio, u.avatar_url, p.content, m.content, d.content, p.media_url
  order by bool_or(r.category in ('child','violence')) desc, max(r.created_at) desc limit 100;
end $$;

create or replace function public.admin_moderate(kind text, target text, remove boolean) returns void language plpgsql security definer set search_path='' as $$
declare what text;
begin
  perform app.require_admin();
  select left(string_agg(app.category_name(category), ', '),300) into what from public.reports r
   where (kind='post' and r.post_id::text=target) or (kind='message' and r.message_id::text=target)
      or (kind='dm' and r.dm_id::text=target) or (kind='user' and r.reported_user_id::text=target);
  perform app.log(case when remove then 'removeu' else 'manteve' end, kind||' '||target, coalesce(what,''));
  if kind='post' then
    if remove then delete from public.posts where id=target::bigint;
    else delete from public.reports where post_id=target::bigint; update public.posts set is_hidden=false where id=target::bigint; end if;
  elsif kind='message' then
    if remove then delete from public.messages where id=target::bigint;
    else delete from public.reports where message_id=target::bigint; end if;
  elsif kind='dm' then
    if remove then delete from public.direct_messages d where d.id=target::bigint and exists(select 1 from public.reports r where r.dm_id=d.id);
    else delete from public.reports where dm_id=target::bigint; end if;
  elsif kind='user' then
    if remove then
      if exists(select 1 from app.admins where user_id=target::uuid) then raise exception 'Essa conta é de administração'; end if;
      delete from auth.users where id=target::uuid;
    else delete from public.reports where reported_user_id=target::uuid; end if;
  end if;
end $$;

-- Usuários e grupos
create function public.admin_users(term text default '', max_rows int default 50) returns table (id uuid, username text, display_name text, avatar_url text, email text, created_at timestamptz, last_active date, posts int, reports int, suspended boolean, suspended_until timestamptz, is_admin boolean)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_admin();
  return query
  select p.id, p.username, p.display_name, p.avatar_url, u.email::text, p.created_at,
    (select max(a.day) from app.activity a where a.user_id=p.id),
    (select count(*)::int from public.posts x where x.user_id=p.id),
    (select count(*)::int from public.reports r left join public.posts x on x.id=r.post_id left join public.messages m on m.id=r.message_id left join public.direct_messages d on d.id=r.dm_id where coalesce(x.user_id,m.user_id,d.sender_id,r.reported_user_id)=p.id),
    s.user_id is not null, s.until, exists(select 1 from app.admins a where a.user_id=p.id)
  from public.profiles p join auth.users u on u.id=p.id
  left join app.suspensions s on s.user_id=p.id and (s.until is null or s.until>now())
  where term='' or strpos(lower(p.display_name), lower(term))>0 or strpos(p.username, lower(term))>0 or strpos(lower(u.email), lower(term))>0
  order by p.created_at desc limit least(greatest(max_rows,1),500);
end $$;
create function public.admin_suspend(target uuid, days int, why text) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.require_admin();
  if exists(select 1 from app.admins where user_id=target) then raise exception 'Essa conta é de administração'; end if;
  if days is not null and days not between 1 and 3650 then raise exception 'Prazo inválido'; end if;
  insert into app.suspensions(user_id, until, reason) values (target, now() + make_interval(days => days), left(coalesce(why,''),300))
    on conflict (user_id) do update set until=excluded.until, reason=excluded.reason, created_at=now();
  if days is null then update app.suspensions set until=null where user_id=target; end if;
  perform app.log('suspendeu', coalesce((select '@'||username from public.profiles where id=target),target::text), coalesce(days||' dias. ','sem prazo. ')||coalesce(why,''));
end $$;
create function public.admin_unsuspend(target uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.require_admin();
  delete from app.suspensions where user_id=target;
  perform app.log('reativou', coalesce((select '@'||username from public.profiles where id=target),target::text));
end $$;
create function public.admin_delete_user(target uuid, why text) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.require_admin();
  if exists(select 1 from app.admins where user_id=target) then raise exception 'Essa conta é de administração'; end if;
  perform app.log('excluiu a conta', coalesce((select '@'||username from public.profiles where id=target),target::text), coalesce(why,''));
  delete from auth.users where id=target;
end $$;
create function public.admin_groups(term text default '') returns table (id bigint, name text, kind text, is_closed boolean, members int, owner text, created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_admin();
  return query select g.id, g.name, g.kind, g.is_closed, g.members_count, p.username, g.created_at
  from public.groups g join public.profiles p on p.id=g.owner_id
  where term='' or strpos(lower(g.name), lower(term))>0
  order by g.created_at desc limit 200;
end $$;
create function public.admin_delete_group(gid bigint, why text) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.require_admin();
  perform app.log('excluiu o grupo', coalesce((select name from public.groups where id=gid), gid::text), coalesce(why,''));
  delete from public.groups where id=gid;
end $$;

-- Suporte, avisos, painel, equipe e registro
create function public.admin_tickets(only_open boolean default true) returns table (id bigint, subject text, status text, updated_at timestamptz, user_id uuid, username text, email text)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_admin();
  return query select t.id, t.subject, t.status, t.updated_at, p.id, p.username, u.email::text
  from public.support_tickets t join public.profiles p on p.id=t.user_id join auth.users u on u.id=p.id
  where not only_open or t.status='open' order by t.updated_at desc limit 200;
end $$;
create function public.admin_reply(ticket bigint, content text, close boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.require_admin();
  if btrim(coalesce(content,''))<>'' then insert into public.support_messages(ticket_id, from_admin, content) values (ticket, true, btrim(content)); end if;
  update public.support_tickets set status=case when close then 'closed' else 'answered' end, updated_at=now() where id=ticket;
  perform app.log(case when close then 'encerrou o chamado' else 'respondeu o chamado' end, ticket::text);
end $$;
create function public.admin_announce(title text, body text) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.require_admin();
  insert into public.announcements(title, body) values (btrim(title), btrim(body));
  perform app.log('publicou um aviso', title);
end $$;
create function public.admin_remove_announcement(aid bigint) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.require_admin();
  delete from public.announcements where id=aid;
  perform app.log('removeu um aviso', aid::text);
end $$;
create function public.admin_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform app.require_admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'new_7d', (select count(*) from public.profiles where created_at > now()-interval '7 days'),
    'active_today', (select count(*) from app.activity where day=today),
    'active_7d', (select count(distinct user_id) from app.activity where day > today-7),
    'active_30d', (select count(distinct user_id) from app.activity where day > today-30),
    'posts', (select count(*) from public.posts),
    'posts_7d', (select count(*) from public.posts where created_at > now()-interval '7 days'),
    'groups', (select count(*) from public.groups),
    'suspended', (select count(*) from app.suspensions where until is null or until>now()),
    'reports_open', (select count(distinct (post_id, message_id, dm_id, reported_user_id)) from public.reports),
    'reports_resolved_30d', (select count(*) from app.admin_log where action in ('removeu','manteve') and created_at > now()-interval '30 days'),
    'support_open', (select count(*) from public.support_tickets where status='open'),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('name', app.category_name(category), 'total', n) order by n desc),'[]') from (select category, count(*) n from public.reports group by category) c),
    'days', (select jsonb_agg(jsonb_build_object('day', d::date,
        'active', (select count(*) from app.activity a where a.day=d::date),
        'new', (select count(*) from public.profiles p where (p.created_at at time zone 'America/Sao_Paulo')::date=d::date)) order by d)
      from generate_series(today-13, today, interval '1 day') d));
end $$;
create function public.admin_team() returns table (id uuid, username text, display_name text, email text, is_owner boolean)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_admin();
  return query select p.id, p.username, p.display_name, u.email::text, a.is_owner
  from app.admins a join public.profiles p on p.id=a.user_id join auth.users u on u.id=p.id order by a.is_owner desc, p.username;
end $$;
-- Só o dono define quem é administrador.
create function public.admin_set_admin(target uuid, make boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from app.admins where user_id=auth.uid() and is_owner) then raise exception 'Só o dono do app pode definir administradores'; end if;
  if exists(select 1 from app.admins where user_id=target and is_owner) then raise exception 'O dono não pode ser alterado'; end if;
  if make then
    insert into app.admins(user_id) values (target) on conflict do nothing;
    delete from app.suspensions where user_id=target;
  else delete from app.admins where user_id=target; end if;
  perform app.log(case when make then 'tornou administrador' else 'removeu da administração' end, coalesce((select '@'||username from public.profiles where id=target),target::text));
end $$;
create function public.admin_history() returns table (id bigint, admin_name text, action text, target text, details text, created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_admin();
  return query select l.id, l.admin_name, l.action, l.target, l.details, l.created_at from app.admin_log l order by l.id desc limit 200;
end $$;

revoke execute on function app.log(text,text,text), app.notify_email(text,text) from public, authenticated, anon;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and (p.proname like 'admin\_%' or p.proname='my_status') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Migração: índices nas chaves estrangeiras e livro enviado em conversas
alter table public.direct_messages add column book_id bigint references public.books(id) on delete set null;
alter table public.messages add column book_id bigint references public.books(id) on delete set null;
grant insert (book_id) on public.direct_messages to authenticated;
grant insert (book_id) on public.messages to authenticated;
create index on public.direct_messages (book_id);
create index on public.messages (book_id);
create index on public.messages (channel_id, created_at desc, id desc);
create index on public.messages (user_id);
create index on public.poll_votes (user_id);
create index on public.poll_votes (option_id);
create index on public.group_sanctions (user_id);
create index on public.follows (following_id);
create index on public.blocks (blocked_id);
create index on public.reports (reported_user_id);
create index on public.reports (post_id);
create index on public.reports (message_id);
create index on public.books (created_by);
create index on public.user_books (book_id);
create index on public.shelf_books (book_id);
create index on public.poll_options (post_id);
create index on public.poll_options (book_id);
create index on public.groups (owner_id);
create index on public.groups (current_book_id);
create index on public.group_members (user_id);
create index on public.group_books (book_id);
create index on public.posts (book_id);
create index on public.posts (repost_of);
create index on public.post_likes (user_id);
create index on public.notifications (actor_id);
create index on public.notifications (post_id);

-- Migração: aviso de capacidade por e-mail (60%, 80% e 90%)
create extension if not exists pg_cron;
create table app.capacity_alerts (resource text primary key, level int not null);
alter table app.capacity_alerts enable row level security;
create function app.check_capacity() returns void language plpgsql security definer set search_path='' as $$
declare r record; lvl int; last int;
begin
  for r in
    select 'banco de dados' as name, pg_database_size(current_database())::numeric as used, 500000000::numeric as lim
    union all
    select 'fotos e arquivos', coalesce(sum((metadata->>'size')::bigint),0)::numeric, 1000000000 from storage.objects
  loop
    lvl := case when r.used >= r.lim*0.9 then 90 when r.used >= r.lim*0.8 then 80 when r.used >= r.lim*0.6 then 60 else 0 end;
    select level into last from app.capacity_alerts where resource=r.name;
    if lvl > coalesce(last,0) then
      perform app.notify_email('Lendo: '||r.name||' passou de '||lvl||'%',
        'O uso de '||r.name||' chegou a '||round(r.used*100/r.lim)||'% do plano grátis do Supabase ('||round(r.used/1000000)||' MB de '||round(r.lim/1000000)||' MB).'||
        E'\n\nVeja em supabase.com, projeto lendo, se é hora de limpar dados antigos ou mudar de plano.');
    end if;
    insert into app.capacity_alerts values (r.name, lvl) on conflict (resource) do update set level=excluded.level;
  end loop;
end $$;
revoke all on function app.check_capacity() from public, anon, authenticated;
select cron.schedule('lendo-capacidade', '0 12 * * *', 'select app.check_capacity()');

-- Migração: avatares ilustrados da demonstração (desfeita por scripts/apagar-demo.sql)
alter table public.profiles drop constraint avatar_from_storage,
  add constraint avatar_from_storage check (avatar_url is null
    or avatar_url like 'https://asxqattaemdmponblgxn.supabase.co/storage/v1/object/public/media/'||id||'/%'
    or avatar_url like 'https://api.dicebear.com/9.x/%');

-- Migração: quem é o criador do app (para o selo no perfil)
create function public.app_owner() returns uuid language sql stable security definer set search_path='' as
$$ select user_id from app.admins where is_owner limit 1 $$;
revoke execute on function public.app_owner() from public, anon;
grant execute on function public.app_owner() to authenticated;

-- Explorar: mais curtidas primeiro
create index if not exists posts_top_idx on public.posts (likes_count desc, created_at desc, id desc) where parent_post_id is null;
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

-- Notificações no celular. O envio é feito pela função supabase/functions/push.
create table public.push_tokens (
  token text primary key check (char_length(token) between 20 and 4096),
  user_id uuid not null references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default now());
create index on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;
grant delete, select on public.push_tokens to service_role;

create function public.register_push(t text) returns void language sql security definer set search_path='' as $$
  insert into public.push_tokens(token, user_id) select t, auth.uid() where auth.uid() is not null
  on conflict (token) do update set user_id=excluded.user_id, updated_at=now();
$$;
create function public.unregister_push(t text) returns void language sql security definer set search_path='' as
$$ delete from public.push_tokens where token=t and user_id=auth.uid() $$;
revoke execute on function public.register_push(text), public.unregister_push(text) from public, anon;
grant execute on function public.register_push(text), public.unregister_push(text) to authenticated;

select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'push_hook');

create function public.push_data(hook text, target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if hook is distinct from (select decrypted_secret from vault.decrypted_secrets where name='push_hook') then return null; end if;
  return jsonb_build_object(
    'account', (select decrypted_secret from vault.decrypted_secrets where name='fcm_service_account'),
    'tokens', coalesce((select jsonb_agg(token) from public.push_tokens where user_id=target), '[]'::jsonb));
end $$;
revoke execute on function public.push_data(text,uuid) from public, anon, authenticated;
grant execute on function public.push_data(text,uuid) to service_role;

create function app.push(target uuid, actor uuid, kind text, body text, route text) returns void language plpgsql security definer set search_path='' as $$
declare who text;
begin
  if not exists(select 1 from public.push_tokens where user_id=target)
    or exists(select 1 from public.blocks where (blocker_id=target and blocked_id=actor) or (blocker_id=actor and blocked_id=target)) then return; end if;
  select display_name into who from public.profiles where id=actor;
  perform net.http_post(
    url := 'https://asxqattaemdmponblgxn.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-hook',(select decrypted_secret from vault.decrypted_secrets where name='push_hook')),
    body := jsonb_build_object('user', target, 'title', coalesce(who,'Lendo'), 'body', left(body,160), 'kind', kind, 'route', route));
exception when others then raise warning 'notificacao falhou: %', sqlerrm;
end $$;
revoke execute on function app.push(uuid,uuid,text,text,text) from public, anon, authenticated;

create function app.push_dm() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform app.push(new.recipient_id, new.sender_id, 'message', new.content, '/dm/' || new.sender_id);
  return null;
end $$;
create trigger zz_push_dm after insert on public.direct_messages for each row execute function app.push_dm();

create function app.push_notification() returns trigger language plpgsql security definer set search_path='' as $$
declare txt text; reply text;
begin
  if new.kind = 'reply' then
    select content into reply from public.posts where parent_post_id=new.post_id and user_id=new.actor_id and not is_hidden order by id desc limit 1;
    txt := 'Respondeu sua publicação: ' || coalesce(reply,'');
  elsif new.kind = 'repost' then txt := 'Repostou sua publicação';
  elsif new.kind = 'follow' then txt := 'Começou a seguir você';
  else return null; -- curtida não toca o celular
  end if;
  perform app.push(new.user_id, new.actor_id, new.kind, txt,
    case when new.kind='follow' then '/user/' || new.actor_id else '/post/' || new.post_id end);
  return null;
end $$;
create trigger zz_push_notification after insert on public.notifications for each row execute function app.push_notification();

-- Responder mensagem (sala, privado e sala -> privado) e menções com @.
alter table public.messages add column reply_to bigint references public.messages(id) on delete set null;
alter table public.direct_messages add column reply_to bigint references public.direct_messages(id) on delete set null;
alter table public.direct_messages add column from_message bigint references public.messages(id) on delete set null;
create index on public.messages (reply_to) where reply_to is not null;
create index on public.direct_messages (reply_to) where reply_to is not null;
create index on public.direct_messages (from_message) where from_message is not null;
grant insert (reply_to) on public.messages to authenticated;
grant insert (reply_to, from_message) on public.direct_messages to authenticated;

create function app.reply_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name = 'messages' then
    if new.reply_to is not null and not exists(select 1 from public.messages m where m.id=new.reply_to and m.channel_id=new.channel_id) then new.reply_to := null; end if;
    return new;
  end if;
  if new.reply_to is not null and not exists(select 1 from public.direct_messages d where d.id=new.reply_to
    and ((d.sender_id=new.sender_id and d.recipient_id=new.recipient_id) or (d.sender_id=new.recipient_id and d.recipient_id=new.sender_id))) then new.reply_to := null; end if;
  if new.from_message is not null and not exists(select 1 from public.messages m
    join public.channels c on c.id=m.channel_id join public.group_members g on g.group_id=c.group_id and g.user_id=new.sender_id
    where m.id=new.from_message and m.user_id in (new.sender_id, new.recipient_id)) then new.from_message := null; end if;
  return new;
end $$;
create trigger reply_guard before insert on public.messages for each row execute function app.reply_guard();
create trigger reply_guard before insert on public.direct_messages for each row execute function app.reply_guard();

create function app.push_channel() returns trigger language plpgsql security definer set search_path='' as $$
declare room text; gid bigint; answered uuid; target uuid;
begin
  if new.is_hidden then return null; end if;
  select name, group_id into room, gid from public.channels where id=new.channel_id;
  select user_id into answered from public.messages where id=new.reply_to;
  if answered is not null and answered <> new.user_id
    and exists(select 1 from public.group_members where group_id=gid and user_id=answered) then
    perform app.push(answered, new.user_id, 'reply', 'Respondeu você em #' || room || ': ' || new.content, '/channel/' || new.channel_id);
  end if;
  for target in
    select p.id from public.group_members g join public.profiles p on p.id=g.user_id
    where g.group_id=gid and p.id <> new.user_id and p.id is distinct from answered
      and exists(select 1 from regexp_matches(lower(new.content), '@([a-z0-9_.]{3,30})', 'g') x where p.username in (x[1], rtrim(x[1],'.')))
    limit 5
  loop
    perform app.push(target, new.user_id, 'mention', 'Mencionou você em #' || room || ': ' || new.content, '/channel/' || new.channel_id);
  end loop;
  return null;
end $$;
create trigger zz_push_channel after insert on public.messages for each row execute function app.push_channel();

create or replace function app.push_dm() returns trigger language plpgsql security definer set search_path='' as $$
declare prefix text := '';
begin
  if new.from_message is not null then prefix := 'Respondeu no privado sua mensagem do grupo: ';
  elsif exists(select 1 from public.direct_messages where id=new.reply_to and sender_id=new.recipient_id) then prefix := 'Respondeu você: ';
  end if;
  perform app.push(new.recipient_id, new.sender_id, 'message', prefix || new.content, '/dm/' || new.sender_id);
  return null;
end $$;

-- ===== Grupos: reações nas mensagens das salas e recado fixado =====
create table public.message_reactions (
  message_id bigint not null references public.messages(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  channel_id bigint not null references public.channels(id) on delete cascade,
  emoji text not null check (emoji in ('❤️','😂','😮','😢','🔥','👏')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id));
create index on public.message_reactions (channel_id, message_id);
create index on public.message_reactions (user_id);
alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, authenticated;
grant select, delete on public.message_reactions to authenticated;
grant insert (message_id, emoji) on public.message_reactions to authenticated;
grant update (emoji) on public.message_reactions to authenticated;

create policy r on public.message_reactions for select to authenticated
  using (not app.blocked(user_id) and exists(select 1 from public.messages m where m.id=message_id));
create policy i on public.message_reactions for insert to authenticated
  with check (user_id=auth.uid() and exists(select 1 from public.messages m join public.channels c on c.id=m.channel_id
    join public.group_members g on g.group_id=c.group_id and g.user_id=auth.uid() where m.id=message_id and not g.is_muted));
create policy u on public.message_reactions for update to authenticated using (user_id=auth.uid())
  with check (user_id=auth.uid() and exists(select 1 from public.messages m join public.channels c on c.id=m.channel_id
    join public.group_members g on g.group_id=c.group_id and g.user_id=auth.uid() where m.id=message_id and not g.is_muted));
create policy d on public.message_reactions for delete to authenticated using (user_id=auth.uid());

create function app.reaction_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform app.require_social();
  select channel_id into new.channel_id from public.messages where id=new.message_id;
  return new;
end $$;
create trigger reaction_guard before insert or update on public.message_reactions for each row execute function app.reaction_guard();
create trigger suspended before insert or update on public.message_reactions for each row execute function app.block_suspended();
alter publication supabase_realtime add table public.message_reactions;

create table public.group_notes (
  group_id bigint primary key references public.groups(id) on delete cascade,
  content text not null check (char_length(content) <= 300 and char_length(btrim(content, E' \t\r\n')) >= 1),
  author_id uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now());
create index on public.group_notes (author_id);
alter table public.group_notes enable row level security;
revoke all on public.group_notes from anon, authenticated;
grant select, delete on public.group_notes to authenticated;
grant insert (group_id, content) on public.group_notes to authenticated;
grant update (group_id, content) on public.group_notes to authenticated;

create policy r on public.group_notes for select to authenticated
  using (app.can_see_group(group_id) and (author_id is null or not app.blocked(author_id)));
create policy i on public.group_notes for insert to authenticated with check (author_id=auth.uid() and app.role_in(group_id) in ('admin','moderator'));
create policy u on public.group_notes for update to authenticated using (app.role_in(group_id) in ('admin','moderator'))
  with check (author_id=auth.uid() and app.role_in(group_id) in ('admin','moderator'));
create policy d on public.group_notes for delete to authenticated using (app.role_in(group_id) in ('admin','moderator'));

create function app.note_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then return new; end if;
  perform app.require_social();
  new.author_id := auth.uid(); new.updated_at := now();
  return new;
end $$;
-- A exclusão da conta zera author_id: o gatilho só olha mudanças de texto.
create trigger note_guard before insert or update of content on public.group_notes for each row execute function app.note_guard();
create trigger content_guard before insert or update of content on public.group_notes for each row execute function app.content_guard();
create trigger suspended before insert or update of content on public.group_notes for each row execute function app.block_suspended();
revoke execute on function app.reaction_guard(), app.note_guard() from public, anon, authenticated;

alter table public.reading_prefs add column genres text[] not null default '{}' check (cardinality(genres) <= 20);

-- Adultos entram no ranking sozinhos (podem sair); menores continuam escolhendo.
create function app.join_rank() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if app.age_of(new.user_id) >= 18 then
    insert into public.reading_prefs(user_id, in_rank) values (new.user_id, true) on conflict (user_id) do update set in_rank = true;
  end if;
  return null;
end $$;
revoke execute on function app.join_rank() from public, anon, authenticated;
create trigger join_rank after insert on app.ages for each row execute function app.join_rank();

-- Estilo e ritmo dos grupos; livros escritos pela própria pessoa (privados).
alter table public.groups add column genre text check (char_length(genre) <= 40), add column pace text check (pace in ('week','fortnight','month','free'));
create index on public.groups (genre);
create table public.writings (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  synopsis text not null default '' check (char_length(synopsis) <= 600),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, user_id));
create table public.writing_chapters (
  id bigint generated always as identity primary key,
  writing_id bigint not null, user_id uuid not null default auth.uid(),
  title text not null default '' check (char_length(title) <= 120),
  content text not null default '' check (char_length(content) <= 60000),
  updated_at timestamptz not null default now(),
  foreign key (writing_id, user_id) references public.writings(id, user_id) on delete cascade);
create index on public.writings (user_id, updated_at desc);
create index on public.writing_chapters (writing_id, id);
alter table public.writings enable row level security;
alter table public.writing_chapters enable row level security;
create policy own on public.writings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.writing_chapters for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.writings, public.writing_chapters from anon, authenticated;
grant select, insert, update, delete on public.writings, public.writing_chapters to authenticated;

-- Livros feitos com IA: marca permanente, chave pessoal para o MCP.
alter table public.writings add column ai boolean not null default false;
alter table public.posts add column ai boolean not null default false;
create function app.keep_ai() returns trigger language plpgsql set search_path='' as $$
begin
  if old.ai and not new.ai and coalesce(auth.role(), '') = 'authenticated' then new.ai := true; end if;
  return new;
end $$;
grant execute on function app.keep_ai() to authenticated;
create trigger keep_ai before update on public.writings for each row execute function app.keep_ai();
create trigger keep_ai before update on public.posts for each row execute function app.keep_ai();

create table app.mcp_keys (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  hash text not null unique, created_at timestamptz not null default now());
alter table app.mcp_keys enable row level security;

create function public.mcp_key_new() returns text language plpgsql security definer set search_path='' as $$
declare k text := 'lnd_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  insert into app.mcp_keys(user_id, hash) values (auth.uid(), encode(sha256(convert_to(k, 'UTF8')), 'hex'))
    on conflict (user_id) do update set hash = excluded.hash, created_at = now();
  return k;
end $$;
create function public.mcp_key_status() returns timestamptz language sql stable security definer set search_path='' as
$$ select created_at from app.mcp_keys where user_id = auth.uid() $$;
create function public.mcp_key_revoke() returns void language sql security definer set search_path='' as
$$ delete from app.mcp_keys where user_id = auth.uid() $$;
-- Só a função do servidor consulta: devolve o dono da chave, se não estiver suspenso.
create function public.mcp_user(key_hash text) returns uuid language sql stable security definer set search_path='' as
$$ select k.user_id from app.mcp_keys k where k.hash = key_hash
   and not exists(select 1 from app.suspensions s where s.user_id = k.user_id and (s.until is null or s.until > now())) $$;
revoke execute on function public.mcp_key_new(), public.mcp_key_status(), public.mcp_key_revoke(), public.mcp_user(text) from public, anon, authenticated;
grant execute on function public.mcp_key_new(), public.mcp_key_status(), public.mcp_key_revoke() to authenticated;
grant execute on function public.mcp_user(text) to service_role;

-- Ficha do livro: respostas do passo a passo.
alter table public.writings add column plan jsonb not null default '{}' check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) < 8000);

-- Explorar: cada vez que o engajamento dobra vale 12 horas de novidade.
alter table public.posts add column if not exists hot double precision not null default 0;
create or replace function app.set_post_hot() returns trigger language plpgsql set search_path='' as $$
begin
  new.hot := extract(epoch from new.created_at)/43200 + ln(1 + greatest(new.likes_count,0) + 2*greatest(new.replies_count,0))/ln(2);
  return new;
end $$;
drop trigger if exists zz_post_hot on public.posts;
create trigger zz_post_hot before insert or update of likes_count, replies_count, created_at, hot on public.posts
  for each row execute function app.set_post_hot();
update public.posts set hot = 0;
create index if not exists posts_hot_idx on public.posts (hot desc, id desc) where parent_post_id is null;

-- ===== Livros publicados no Lendo, com avaliações =====
create table public.publications (
  id bigint generated always as identity primary key,
  writing_id bigint not null unique references public.writings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  synopsis text not null check (char_length(synopsis) between 1 and 600),
  cover_url text,
  genre text not null default '' check (char_length(genre) <= 40),
  ai boolean not null default false,
  is_hidden boolean not null default false,
  ratings int not null default 0, stars_sum int not null default 0,
  chapters int not null default 0,
  published_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint cover_from_storage check (cover_url is null or cover_url like 'https://asxqattaemdmponblgxn.supabase.co/storage/v1/object/public/media/'||user_id||'/%'));
create index on public.publications (published_at desc);
create index on public.publications (user_id);
create table public.publication_chapters (
  publication_id bigint not null references public.publications(id) on delete cascade,
  n int not null, title text not null default '', content text not null,
  primary key (publication_id, n));
create table public.publication_reviews (
  id bigint generated always as identity primary key,
  publication_id bigint not null references public.publications(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (publication_id, user_id));
create index on public.publication_reviews (user_id);

alter table public.publications enable row level security;
alter table public.publication_chapters enable row level security;
alter table public.publication_reviews enable row level security;
create policy r on public.publications for select to authenticated
  using (user_id=auth.uid() or public.is_admin() or (not is_hidden and not app.blocked(user_id)));
create policy d on public.publications for delete to authenticated using (user_id=auth.uid());
create policy r on public.publication_chapters for select to authenticated
  using (exists(select 1 from public.publications p where p.id=publication_id));
create policy r on public.publication_reviews for select to authenticated
  using (exists(select 1 from public.publications p where p.id=publication_id)
    and (user_id=auth.uid() or public.is_admin() or (not is_hidden and not app.blocked(user_id))));
create policy i on public.publication_reviews for insert to authenticated
  with check (user_id=auth.uid() and exists(select 1 from public.publications p where p.id=publication_id and p.user_id<>auth.uid() and not p.is_hidden));
create policy u on public.publication_reviews for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy d on public.publication_reviews for delete to authenticated using (user_id=auth.uid());
revoke all on public.publications, public.publication_chapters, public.publication_reviews from anon, authenticated;
grant select, delete on public.publications to authenticated;
grant select on public.publication_chapters to authenticated;
grant select, delete on public.publication_reviews to authenticated;
grant insert (publication_id, stars, comment), update (stars, comment) on public.publication_reviews to authenticated;

-- Publicar (ou atualizar): copia os capítulos escolhidos. Os rascunhos continuam privados.
create function public.publish_book(writing bigint, chapter_ids bigint[], cover text default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare w public.writings; pid bigint; c record; i int := 0;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  perform app.require_social();
  if app.suspended() then raise exception 'Sua conta está suspensa.'; end if;
  select * into w from public.writings where id=writing and user_id=auth.uid();
  if not found then raise exception 'Livro não encontrado.'; end if;
  if btrim(w.synopsis) = '' then raise exception 'Escreva a sinopse antes de publicar.'; end if;
  if app.has_banned(w.title || ' ' || w.synopsis) then
    raise exception 'O nome ou a sinopse tem uma palavra ou frase que não é permitida no Lendo.'; end if;
  insert into public.publications(writing_id, user_id, title, synopsis, cover_url, genre, ai)
    values (w.id, w.user_id, btrim(w.title), btrim(w.synopsis), cover, left(coalesce(w.plan->>'genre',''),40), w.ai)
    on conflict (writing_id) do update set title=excluded.title, synopsis=excluded.synopsis, cover_url=excluded.cover_url,
      genre=excluded.genre, ai=excluded.ai, updated_at=now()
    returning id into pid;
  delete from public.publication_chapters where publication_id=pid;
  for c in select title, content from public.writing_chapters
    where writing_id=w.id and id = any(chapter_ids) and btrim(content) <> '' order by id limit 200 loop
    i := i + 1;
    if app.has_banned(c.title || ' ' || c.content) then
      raise exception '% tem uma palavra ou frase que não é permitida no Lendo.', coalesce(nullif(btrim(c.title),''), 'Um capítulo'); end if;
    insert into public.publication_chapters values (pid, i, c.title, c.content);
  end loop;
  if i = 0 then raise exception 'Escolha pelo menos um capítulo com texto.'; end if;
  update public.publications set chapters=i where id=pid;
  return pid;
end $$;
revoke execute on function public.publish_book(bigint,bigint[],text) from public, anon;
grant execute on function public.publish_book(bigint,bigint[],text) to authenticated;

create function app.review_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is not null then
    perform app.require_social();
    if app.suspended() then raise exception 'Sua conta está suspensa.'; end if;
    new.comment := btrim(new.comment);
    if app.has_banned(new.comment) then raise exception 'Seu texto tem uma palavra ou frase que não é permitida no Lendo. Mude e tente de novo.'; end if;
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger review_guard before insert or update of stars, comment on public.publication_reviews for each row execute function app.review_guard();

alter table public.notifications add column publication_id bigint references public.publications(id) on delete cascade;
create index on public.notifications (publication_id);
alter table public.notifications drop constraint notifications_kind_check,
  add constraint notifications_kind_check check (kind in ('follow','like','reply','repost','review'));

create function app.after_review() returns trigger language plpgsql security definer set search_path='' as $$
declare pid bigint; owner uuid;
begin
  if tg_op='DELETE' then pid := old.publication_id; else pid := new.publication_id; end if;
  update public.publications p set
    ratings = (select count(*) from public.publication_reviews where publication_id=pid and not is_hidden),
    stars_sum = (select coalesce(sum(stars),0) from public.publication_reviews where publication_id=pid and not is_hidden)
    where p.id=pid returning p.user_id into owner;
  if tg_op='INSERT' and owner <> new.user_id
    and not exists(select 1 from public.notifications where actor_id=new.user_id and publication_id=pid and kind='review')
    then insert into public.notifications(user_id,actor_id,kind,publication_id) values (owner,new.user_id,'review',pid); end if;
  return null;
end $$;
create trigger after_review after insert or update or delete on public.publication_reviews for each row execute function app.after_review();

create or replace function app.push_notification() returns trigger language plpgsql security definer set search_path='' as $$
declare txt text; reply text;
begin
  if new.kind = 'reply' then
    select content into reply from public.posts where parent_post_id=new.post_id and user_id=new.actor_id and not is_hidden order by id desc limit 1;
    txt := 'Respondeu sua publicação: ' || coalesce(reply,'');
  elsif new.kind = 'repost' then txt := 'Repostou sua publicação';
  elsif new.kind = 'follow' then txt := 'Começou a seguir você';
  elsif new.kind = 'review' then txt := 'Avaliou o seu livro';
  else return null; -- curtida não toca o celular
  end if;
  perform app.push(new.user_id, new.actor_id, new.kind, txt,
    case when new.kind='follow' then '/user/' || new.actor_id
         when new.kind='review' then '/obra/' || new.publication_id
         else '/post/' || new.post_id end);
  return null;
end $$;

-- Denúncia de livro publicado e de avaliação
alter table public.reports add column publication_id bigint references public.publications(id) on delete cascade,
  add column review_id bigint references public.publication_reviews(id) on delete cascade;
alter table public.reports drop constraint reports_one_target,
  add constraint reports_one_target check (num_nonnulls(post_id, message_id, reported_user_id, dm_id, publication_id, review_id) = 1),
  add constraint reports_publication_once unique (reporter_id, publication_id),
  add constraint reports_review_once unique (reporter_id, review_id);
create index on public.reports (publication_id);
create index on public.reports (review_id);
alter policy i on public.reports with check (reporter_id=auth.uid()
  and (post_id is null or app.can_see_post(post_id))
  and (message_id is null or exists(select 1 from public.messages m where m.id=message_id))
  and (dm_id is null or exists(select 1 from public.direct_messages d where d.id=dm_id and d.recipient_id=auth.uid()))
  and (publication_id is null or exists(select 1 from public.publications p where p.id=publication_id))
  and (review_id is null or exists(select 1 from public.publication_reviews v where v.id=review_id)));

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
  elsif new.publication_id is not null then
    kind := 'publication'; target := new.publication_id::text;
    select p.user_id, left(p.title||E'\n'||p.synopsis||E'\n'||coalesce((select string_agg(c.content, E'\n' order by c.n) from public.publication_chapters c where c.publication_id=p.id),''), 100000), p.cover_url
      into author, body, media from public.publications p where p.id=new.publication_id;
    if new.category='child' or (select count(distinct reporter_id) from public.reports where publication_id=new.publication_id) >= 3 then
      update public.publications set is_hidden=true where id=new.publication_id and not is_hidden; hidden := found;
    end if;
  elsif new.review_id is not null then
    kind := 'review'; target := new.review_id::text;
    select v.user_id, v.comment into author, body from public.publication_reviews v where v.id=new.review_id;
    if new.category='child' or (select count(distinct reporter_id) from public.reports where review_id=new.review_id) >= 3 then
      update public.publication_reviews set is_hidden=true where id=new.review_id and not is_hidden; hidden := found;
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

create or replace function app.report_email() returns trigger language plpgsql security definer set search_path='' as $$
declare what text := case when new.post_id is not null then 'uma publicação' when new.message_id is not null then 'uma mensagem de grupo' when new.dm_id is not null then 'uma mensagem privada' when new.publication_id is not null then 'um livro publicado' when new.review_id is not null then 'uma avaliação de livro' else 'um usuário' end;
begin
  perform app.notify_email('Lendo: denúncia - '||app.category_name(new.category),
    'Nova denúncia sobre '||what||E'.\nMotivo: '||app.category_name(new.category)||E'\nDescrição: '||new.reason||
    E'\nDenunciado por: @'||coalesce((select username from public.profiles where id=new.reporter_id),'?')||
    E'\n\nAbra o Lendo, aba Admin, para analisar.');
  return null;
end $$;

create or replace function public.admin_reports() returns table (kind text, target text, author_id uuid, author text, content text, media_url text, reasons text, total int, last_at timestamptz, urgent boolean, suspended boolean)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_admin();
  return query
  select case when r.post_id is not null then 'post' when r.message_id is not null then 'message' when r.dm_id is not null then 'dm' when r.publication_id is not null then 'publication' when r.review_id is not null then 'review' else 'user' end,
         coalesce(r.post_id::text, r.message_id::text, r.dm_id::text, r.publication_id::text, r.review_id::text, r.reported_user_id::text),
         u.id, u.username, coalesce(p.content, m.content, d.content, b.title||E'\n'||b.synopsis, v.comment, u.bio, ''), coalesce(p.media_url, b.cover_url, case when r.reported_user_id is not null then u.avatar_url end),
         string_agg(app.category_name(r.category)||': '||r.reason, E'\n' order by r.created_at), count(*)::int, max(r.created_at),
         bool_or(r.category in ('child','violence')),
         exists(select 1 from app.suspensions s where s.user_id=u.id and (s.until is null or s.until>now()))
  from public.reports r
  left join public.posts p on p.id=r.post_id
  left join public.messages m on m.id=r.message_id
  left join public.direct_messages d on d.id=r.dm_id
  left join public.publications b on b.id=r.publication_id
  left join public.publication_reviews v on v.id=r.review_id
  join public.profiles u on u.id=coalesce(p.user_id, m.user_id, d.sender_id, b.user_id, v.user_id, r.reported_user_id)
  group by r.post_id, r.message_id, r.dm_id, r.publication_id, r.review_id, r.reported_user_id, b.title, b.synopsis, b.cover_url, v.comment, u.id, u.username, u.bio, u.avatar_url, p.content, m.content, d.content, p.media_url
  order by bool_or(r.category in ('child','violence')) desc, max(r.created_at) desc limit 100;
end $$;

create or replace function public.admin_moderate(kind text, target text, remove boolean) returns void language plpgsql security definer set search_path='' as $$
declare what text; author uuid;
begin
  perform app.require_admin();
  select left(string_agg(app.category_name(category), ', '),300) into what from public.reports r
   where (kind='post' and r.post_id::text=target) or (kind='message' and r.message_id::text=target)
      or (kind='dm' and r.dm_id::text=target) or (kind='user' and r.reported_user_id::text=target)
      or (kind='publication' and r.publication_id::text=target) or (kind='review' and r.review_id::text=target);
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
  elsif kind='publication' then
    if remove then delete from public.publications where id=target::bigint returning user_id into author;
    else delete from public.reports where publication_id=target::bigint; update public.publications set is_hidden=false where id=target::bigint; end if;
  elsif kind='review' then
    if remove then delete from public.publication_reviews where id=target::bigint returning user_id into author;
    else delete from public.reports where review_id=target::bigint; update public.publication_reviews set is_hidden=false where id=target::bigint; end if;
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

-- ===== Reações nas mensagens privadas =====
create table public.dm_reactions (
  message_id bigint not null references public.direct_messages(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('❤️','😂','😮','😢','🔥','👏')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id));
create index on public.dm_reactions (user_id);
alter table public.dm_reactions enable row level security;
revoke all on public.dm_reactions from anon, authenticated;
grant select, delete on public.dm_reactions to authenticated;
grant insert (message_id, emoji), update (emoji) on public.dm_reactions to authenticated;
create policy r on public.dm_reactions for select to authenticated
  using (not app.blocked(user_id) and exists(select 1 from public.direct_messages m where m.id=message_id and auth.uid() in (m.sender_id, m.recipient_id)));
create policy i on public.dm_reactions for insert to authenticated
  with check (user_id=auth.uid() and exists(select 1 from public.direct_messages m where m.id=message_id and auth.uid() in (m.sender_id, m.recipient_id)
    and not app.blocked(case when m.sender_id=auth.uid() then m.recipient_id else m.sender_id end)));
create policy u on public.dm_reactions for update to authenticated using (user_id=auth.uid())
  with check (user_id=auth.uid() and exists(select 1 from public.direct_messages m where m.id=message_id and auth.uid() in (m.sender_id, m.recipient_id)
    and not app.blocked(case when m.sender_id=auth.uid() then m.recipient_id else m.sender_id end)));
create policy d on public.dm_reactions for delete to authenticated using (user_id=auth.uid());
create function app.dm_reaction_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform app.require_social();
  return new;
end $$;
revoke execute on function app.dm_reaction_guard() from public, anon, authenticated;
create trigger dm_reaction_guard before insert or update on public.dm_reactions for each row execute function app.dm_reaction_guard();
create trigger suspended before insert or update on public.dm_reactions for each row execute function app.block_suspended();
alter publication supabase_realtime add table public.dm_reactions;

-- ===== Publicações oficiais (Lendo · Moderadores) =====
-- migração: official_posts_moderators
alter table public.posts add column official boolean not null default false;
create index posts_official on public.posts (created_at desc, id desc) where official;

create function app.official_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op = 'INSERT' then
    if new.official and (not public.is_admin() or new.user_id is distinct from auth.uid())
      then raise exception 'Só a administração publica como Lendo · Moderadores'; end if;
  elsif new.official is distinct from old.official then
    if not public.is_admin() or new.user_id is distinct from auth.uid()
      then raise exception 'Só a administração publica como Lendo · Moderadores'; end if;
  elsif new.official and not public.is_admin()
      and (new.content is distinct from old.content or new.media_url is distinct from old.media_url) then
    -- Quem deixou a administração pode editar o próprio post, mas ele deixa de ser oficial.
    new.official := false;
  end if;
  if new.official and (new.parent_post_id is not null or new.repost_of is not null or new.group_id is not null)
    then raise exception 'Publicação oficial é só no Feed Global'; end if;
  return new;
end $$;
revoke execute on function app.official_guard() from public, anon, authenticated;
-- "zz": roda depois das outras travas, já com grupo e resposta definidos.
create trigger zz_official_guard before insert or update of official, content, media_url, group_id on public.posts
  for each row execute function app.official_guard();
grant update (official) on public.posts to authenticated;

create function public.app_moderators() returns setof uuid language sql stable security definer set search_path='' as
$$ select user_id from app.admins $$;
revoke execute on function public.app_moderators() from public, anon;
grant execute on function public.app_moderators() to authenticated;

-- A administração precisa abrir uma publicação denunciada mesmo quando ela já foi escondida.
create function app.admin_sees_report(pid bigint) returns boolean language sql stable security definer set search_path='' as
$$ select public.is_admin() and exists(select 1 from public.reports r where r.post_id=pid) $$;
create policy r_admin_reported on public.posts for select to authenticated using (app.admin_sees_report(id));

-- ===== Resposta para quem denunciou e aba de contestações =====
alter table public.support_tickets add column ref text;
create or replace function public.admin_moderate(kind text, target text, remove boolean) returns void language plpgsql security definer set search_path='' as $$
declare what text; author uuid; reporters uuid[]; who uuid;
begin
  perform app.require_admin();
  select left(string_agg(app.category_name(category), ', '),300), array_agg(distinct reporter_id) into what, reporters from public.reports r
   where (kind='post' and r.post_id::text=target) or (kind='message' and r.message_id::text=target)
      or (kind='dm' and r.dm_id::text=target) or (kind='user' and r.reported_user_id::text=target)
      or (kind='publication' and r.publication_id::text=target) or (kind='review' and r.review_id::text=target);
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
  elsif kind='publication' then
    if remove then delete from public.publications where id=target::bigint returning user_id into author;
    else delete from public.reports where publication_id=target::bigint; update public.publications set is_hidden=false where id=target::bigint; end if;
  elsif kind='review' then
    if remove then delete from public.publication_reviews where id=target::bigint returning user_id into author;
    else delete from public.reports where review_id=target::bigint; update public.publication_reviews set is_hidden=false where id=target::bigint; end if;
  elsif kind='user' then
    if remove then
      if exists(select 1 from app.admins where user_id=target::uuid) then raise exception 'Essa conta é de administração'; end if;
      delete from auth.users where id=target::uuid;
    else delete from public.reports where reported_user_id=target::uuid; end if;
  end if;
  if author is not null then
    perform app.tell(author, 'Conteúdo removido pela moderação',
      'Uma pessoa da administração analisou e removeu um conteúdo seu. Motivo denunciado: '||coalesce(what,'regras de uso')||'. Para recorrer, responda aqui em até 10 dias.');
    update public.support_tickets t set ref=admin_moderate.kind||' '||admin_moderate.target
     where t.id=(select max(x.id) from public.support_tickets x where x.user_id=author and x.subject='Conteúdo removido pela moderação');
  end if;
  -- quem denunciou recebe a resposta e pode contestar (a lista é lida antes, porque apagar o conteúdo apaga as denúncias)
  foreach who in array coalesce(reporters, '{}') loop
    if who is distinct from author and exists(select 1 from public.profiles where id=who) then
      perform app.tell(who, 'Sua denúncia foi analisada',
        case when remove then 'Analisamos a sua denúncia e removemos o que foi denunciado. Obrigado por ajudar a cuidar do Lendo.'
             else 'Analisamos a sua denúncia e o que foi denunciado continua no ar, porque não encontramos violação das regras.' end
        ||' Motivo informado: '||coalesce(what,'regras de uso')||'. Se não concordar, responda aqui em até 10 dias que analisamos de novo.');
      update public.support_tickets t set ref=admin_moderate.kind||' '||admin_moderate.target
       where t.id=(select max(x.id) from public.support_tickets x where x.user_id=who and x.subject='Sua denúncia foi analisada');
    end if;
  end loop;
end $$;

create function public.admin_appeals() returns table (id bigint, subject text, status text, updated_at timestamptz, username text, ref text)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_admin();
  return query select t.id, t.subject, t.status, t.updated_at, p.username, t.ref
  from public.support_tickets t join public.profiles p on p.id=t.user_id
  where t.subject in ('Sua denúncia foi analisada','Conteúdo removido pela moderação')
    and exists(select 1 from public.support_messages m where m.ticket_id=t.id and not m.from_admin)
  order by (t.status='open') desc, t.updated_at desc limit 200;
end $$;
revoke execute on function public.admin_appeals() from public, anon;
grant execute on function public.admin_appeals() to authenticated;
-- Os avisos de moderação chegam no celular em nome de "Lendo · Moderadores".
create or replace function app.push(target uuid, actor uuid, kind text, body text, route text) returns void language plpgsql security definer set search_path='' as $$
declare who text;
begin
  if not exists(select 1 from public.push_tokens where user_id=target)
    or exists(select 1 from public.blocks where (blocker_id=target and blocked_id=actor) or (blocker_id=actor and blocked_id=target)) then return; end if;
  select display_name into who from public.profiles where id=actor;
  perform net.http_post(
    url := 'https://asxqattaemdmponblgxn.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-hook',(select decrypted_secret from vault.decrypted_secrets where name='push_hook')),
    body := jsonb_build_object('user', target, 'title', coalesce(who, case when actor is null then 'Lendo · Moderadores' else 'Lendo' end), 'body', left(body,160), 'kind', kind, 'route', route));
exception when others then raise warning 'notificacao falhou: %', sqlerrm;
end $$;

create function app.push_moderation() returns trigger language plpgsql security definer set search_path='' as $$
declare owner uuid;
begin
  select user_id into owner from public.support_tickets where id=new.ticket_id
    and subject in ('Sua denúncia foi analisada','Conteúdo removido pela moderação');
  if new.from_admin and owner is not null then perform app.push(owner, null, 'message', new.content, '/support/' || new.ticket_id); end if;
  return null;
end $$;
revoke execute on function app.push_moderation() from public, anon, authenticated;
create trigger zz_push_moderation after insert on public.support_messages for each row execute function app.push_moderation();

-- ===== Avisos e suspensão por gravidade =====
-- migração no Supabase: avisos_suspensao_por_gravidade (app.strikes, app.removed_content, app.admin_moderate + public.admin_moderate,
-- admin_removed, admin_accept_appeal, profile_suspended, notify_suspension, motivo de denúncia plagiarism)

-- Nome do bichinho que acompanha a leitura
alter table public.reading_prefs add column buddy_name text check (char_length(btrim(buddy_name)) between 1 and 20);
alter table public.reading_prefs add column buddy_style jsonb check (jsonb_typeof(buddy_style) = 'object' and length(buddy_style::text) <= 200);
