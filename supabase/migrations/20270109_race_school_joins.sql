-- Campus Race: students from a school with no ambassador yet who have joined (opened the installed app).
-- They move to the ambassador when the admin gives that school away. Safe to run more than once.
create table if not exists public.race_school_joins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  school text not null,
  joined_at timestamptz not null default now(),
  device_id text,
  ip text
);
create index if not exists race_school_joins_school on public.race_school_joins (school);
alter table public.race_school_joins enable row level security; -- no policies: admin (server) only

select 'School joins are ready' as status;
