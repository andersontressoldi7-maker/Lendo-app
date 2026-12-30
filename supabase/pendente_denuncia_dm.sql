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

