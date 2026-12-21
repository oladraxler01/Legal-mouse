-- Live Community Q&A, in-app notifications, best answers, and browsable study groups with
-- "Ask to join" for private groups.
-- Run once in the Supabase SQL Editor (after 20261204_community_fix.sql and
-- 20261123_study_groups_secure_realtime.sql). Safe to re-run.

create extension if not exists pgcrypto;

-- ─── 1. Notifications ───────────────────────────────────────
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  type text not null,               -- answer | accepted | join_request | join_accepted
  body text not null,
  link text,
  actor_name text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
grant select, update, delete on public.notifications to authenticated;

drop policy if exists "notifications_read_own" on public.notifications;
drop policy if exists "notifications_update_own" on public.notifications;
drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_read_own" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications_update_own" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications_delete_own" on public.notifications for delete to authenticated using (user_id = auth.uid());
-- Nobody inserts directly: notifications are written by the functions below.

create or replace function public.display_name(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select nullif(trim(full_name), '') from public.profiles where id = uid), 'A community member');
$$;

create or replace function public.short_title(t text)
returns text language sql immutable as $$
  select case when length(coalesce(t, '')) > 70 then left(t, 67) || '...' else coalesce(t, '') end;
$$;

-- ─── 2. Tell the asker when someone answers ─────────────────
create or replace function public.notify_new_answer()
returns trigger language plpgsql security definer set search_path = public as $$
declare q record;
begin
  select id, title, author_id into q from public.questions where id = new.question_id;
  if q.author_id is not null and q.author_id is distinct from new.author_id then
    insert into public.notifications (user_id, type, body, link, actor_name)
    values (q.author_id, 'answer',
            'answered your question “' || public.short_title(q.title) || '”',
            '/community/' || q.id, public.display_name(new.author_id));
  end if;
  return null;
end;
$$;
drop trigger if exists answers_notify on public.answers;
create trigger answers_notify after insert on public.answers
  for each row execute function public.notify_new_answer();

-- ─── 3. Best answer (only the person who asked can choose) ──
create or replace function public.accept_answer(p_answer_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a record; q record;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id, question_id, author_id into a from public.answers where id = p_answer_id;
  if a.id is null then raise exception 'Answer not found'; end if;
  select id, title, author_id into q from public.questions where id = a.question_id;
  if q.author_id is distinct from auth.uid() then raise exception 'Only the person who asked can choose the best answer'; end if;

  update public.answers set is_accepted = (id = p_answer_id) where question_id = q.id;
  update public.questions set is_resolved = true where id = q.id;

  if a.author_id is not null and a.author_id <> auth.uid() then
    insert into public.notifications (user_id, type, body, link, actor_name)
    values (a.author_id, 'accepted',
            'chose your answer as the best on “' || public.short_title(q.title) || '”',
            '/community/' || q.id, public.display_name(auth.uid()));
  end if;
end;
$$;
grant execute on function public.accept_answer(uuid) to authenticated;

-- ─── 4. Join requests for private groups ────────────────────
create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups (id) on delete cascade,
  user_id uuid not null default auth.uid(),
  status text not null default 'pending',   -- pending | accepted | declined
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);
alter table public.group_join_requests enable row level security;
grant select, delete on public.group_join_requests to authenticated;

create or replace function public.is_group_owner(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.study_groups where id = gid and created_by = auth.uid())
      or exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid() and role = 'owner');
$$;
grant execute on function public.is_group_owner(uuid) to authenticated;

drop policy if exists "join_requests_read" on public.group_join_requests;
drop policy if exists "join_requests_cancel_own" on public.group_join_requests;
create policy "join_requests_read" on public.group_join_requests for select to authenticated
  using (user_id = auth.uid() or public.is_group_owner(group_id));
create policy "join_requests_cancel_own" on public.group_join_requests for delete to authenticated
  using (user_id = auth.uid());

-- Every group, for browsing. Invite codes are never returned.
create or replace function public.list_all_groups()
returns table (id uuid, name text, description text, is_private boolean, member_count int,
               created_at timestamptz, is_member boolean, request_status text)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, coalesce(g.description, ''), coalesce(g.is_private, false),
         coalesce(g.member_count, 0)::int, g.created_at,
         exists (select 1 from public.group_members m where m.group_id = g.id and m.user_id = auth.uid()),
         (select r.status from public.group_join_requests r where r.group_id = g.id and r.user_id = auth.uid())
  from public.study_groups g
  where auth.uid() is not null
  order by g.created_at desc
  limit 200;
$$;
grant execute on function public.list_all_groups() to authenticated;

-- Join an open group straight away, or ask to join a private one. Returns 'joined' or 'requested'.
create or replace function public.request_to_join_group(p_group_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare g record; owner_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id, name, is_private, created_by into g from public.study_groups where id = p_group_id;
  if g.id is null then raise exception 'Group not found'; end if;

  if exists (select 1 from public.group_members where group_id = g.id and user_id = auth.uid()) then
    return 'joined';
  end if;

  if not coalesce(g.is_private, false) then
    insert into public.group_members (group_id, user_id) values (g.id, auth.uid())
      on conflict (group_id, user_id) do nothing;
    return 'joined';
  end if;

  insert into public.group_join_requests (group_id, user_id, status) values (g.id, auth.uid(), 'pending')
    on conflict (group_id, user_id) do update set status = 'pending', created_at = now();

  for owner_id in
    select distinct u from (
      select g.created_by as u
      union select user_id from public.group_members where group_id = g.id and role = 'owner'
    ) s where u is not null
  loop
    insert into public.notifications (user_id, type, body, link, actor_name)
    values (owner_id, 'join_request', 'asked to join ' || g.name, '/groups', public.display_name(auth.uid()));
  end loop;
  return 'requested';
end;
$$;
grant execute on function public.request_to_join_group(uuid) to authenticated;

-- Pending requests on groups I own, with names.
create or replace function public.list_join_requests()
returns table (id uuid, group_id uuid, group_name text, user_id uuid, requester_name text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.group_id, g.name, r.user_id, public.display_name(r.user_id), r.created_at
  from public.group_join_requests r
  join public.study_groups g on g.id = r.group_id
  where r.status = 'pending' and public.is_group_owner(r.group_id)
  order by r.created_at desc;
$$;
grant execute on function public.list_join_requests() to authenticated;

create or replace function public.respond_to_join_request(p_request_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r record; gname text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id, group_id, user_id into r from public.group_join_requests where id = p_request_id;
  if r.id is null then raise exception 'Request not found'; end if;
  if not public.is_group_owner(r.group_id) then raise exception 'Only the group owner can do this'; end if;

  update public.group_join_requests set status = case when p_accept then 'accepted' else 'declined' end
    where id = r.id;

  if p_accept then
    insert into public.group_members (group_id, user_id) values (r.group_id, r.user_id)
      on conflict (group_id, user_id) do nothing;
    select name into gname from public.study_groups where id = r.group_id;
    insert into public.notifications (user_id, type, body, link, actor_name)
    values (r.user_id, 'join_accepted', 'let you into ' || gname, '/groups/' || r.group_id, public.display_name(auth.uid()));
  end if;
end;
$$;
grant execute on function public.respond_to_join_request(uuid, boolean) to authenticated;

-- ─── 5. Live updates ────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['questions', 'answers', 'notifications', 'group_join_requests'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
