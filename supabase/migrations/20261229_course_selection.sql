-- Course selection: students pick 5 courses a session; extra courses are paid (₦500 each, per session).
-- A session is per school. When the admin presses "New session" for a school, every pick and paid
-- course from before that moment stops counting, and those students pick again.

create table if not exists public.student_courses (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  course      text not null,
  source      text not null check (source in ('pick', 'paid')),
  reference   text unique,              -- Paystack reference for paid courses
  amount_kobo integer,
  created_at  timestamptz not null default now()
);
create index if not exists student_courses_user_idx on public.student_courses (user_id, created_at desc);
alter table public.student_courses enable row level security;
drop policy if exists "student_courses read own" on public.student_courses;
create policy "student_courses read own" on public.student_courses for select using (auth.uid() = user_id);
-- No insert/update/delete policies: only the server (service role) writes picks and payments.

create table if not exists public.school_sessions (
  school_key text primary key,          -- lower-case school name ('' = students with no school on record)
  school     text not null,
  started_at timestamptz not null default now()
);
alter table public.school_sessions enable row level security;   -- server only

/* The school a student signed up with (from the waitlist), lower-cased. */
create or replace function public.lm_school_key(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((
    select lower(btrim(w.institution))
      from public.waitlist w join auth.users u on lower(u.email) = lower(w.email)
     where u.id = p_user and coalesce(btrim(w.institution), '') <> ''
     order by w.created_at desc limit 1), '');
$$;

/* When this student's current session started (picks made before it don't count). */
create or replace function public.lm_session_start(p_user uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select coalesce((select started_at from public.school_sessions where school_key = public.lm_school_key(p_user)), '-infinity'::timestamptz);
$$;

/* Schools for the admin "New session" list: name, waitlist sign-ups, and when the session started. */
create or replace function public.lm_school_list()
returns table (school_key text, school text, students bigint, started_at timestamptz)
language sql stable security definer set search_path = public as $$
  with s as (
    select lower(btrim(institution)) as k, btrim(institution) as name, count(*) as n
      from public.waitlist where coalesce(btrim(institution), '') <> ''
     group by 1, 2
  ), best as (
    select distinct on (k) k, name from s order by k, n desc
  )
  select b.k, b.name, (select sum(n) from s where s.k = b.k)::bigint, ss.started_at
    from best b left join public.school_sessions ss on ss.school_key = b.k
  union all
  select '', 'No school on record', null, (select started_at from public.school_sessions where school_key = '')
  order by 3 desc nulls last, 2;
$$;

revoke all on function public.lm_school_key(uuid) from public, anon, authenticated;
revoke all on function public.lm_session_start(uuid) from public, anon, authenticated;
revoke all on function public.lm_school_list() from public, anon, authenticated;
grant execute on function public.lm_school_key(uuid) to service_role;
grant execute on function public.lm_session_start(uuid) to service_role;
grant execute on function public.lm_school_list() to service_role;
