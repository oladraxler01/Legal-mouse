-- 1) Announcements show as a pop-up on everyone's dashboard. 2) Count how often each account opens the app.
-- Safe to run more than once.

-- ─── Announcements: signed-in students can read the active ones ───
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
drop policy if exists "announcements_read_active" on public.announcements;
create policy "announcements_read_active" on public.announcements for select to authenticated using (is_active);

-- ─── App opens: one row per person per day (Lagos time), with how many times they opened it ───
create table if not exists public.app_opens (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  opens int not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists app_opens_day on public.app_opens (day);
alter table public.app_opens enable row level security; -- only the admin portal reads it

create or replace function public.log_app_open()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.app_opens (user_id, day) values (auth.uid(), (now() at time zone 'Africa/Lagos')::date)
  on conflict (user_id, day) do update set opens = public.app_opens.opens + 1, last_at = now();
end;
$$;
revoke execute on function public.log_app_open() from public, anon;
grant execute on function public.log_app_open() to authenticated;

select 'Announcements and activity tracking are ready' as status;
