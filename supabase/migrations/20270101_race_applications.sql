-- Campus Race: public ambassador applications (no account needed to apply).
-- Run AFTER 20261231_campus_race.sql. Safe to run more than once.
-- Only the app's server reads or writes this table (service role).

create table if not exists public.race_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  school text not null,
  level text,
  whatsapp text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  user_id uuid references auth.users (id) on delete set null,
  welcome_token text,
  ip text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create unique index if not exists race_applications_email_key on public.race_applications (lower(email));
create unique index if not exists race_applications_token_key on public.race_applications (welcome_token) where welcome_token is not null;
create index if not exists race_applications_status_idx on public.race_applications (status, created_at);

alter table public.race_applications enable row level security;
revoke all on public.race_applications from anon, authenticated;
grant all on public.race_applications to service_role;
