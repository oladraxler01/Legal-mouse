-- Waitlist: people who sign up from the landing page (/waitlist).
-- Written only by the server (/api/waitlist) and read only from the admin dashboard (service role),
-- so the list of emails is never readable from the browser.
-- Run once in the Supabase SQL Editor. Safe to re-run.

create extension if not exists pgcrypto;

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  role text not null default 'student',          -- student | lecturer | lawyer | other
  institution text,
  level text,                                    -- e.g. 300 Level, Final year, Law School
  interests text[] not null default '{}',        -- features they're most interested in
  heard_from text,                               -- how they heard about Legal Mouse
  note text,
  source text,                                   -- page / campaign it came from
  invited_at timestamptz,                        -- set when you send them access
  created_at timestamptz not null default now()
);

-- One entry per email, case-insensitive.
create unique index if not exists waitlist_email_key on public.waitlist (lower(email));
create index if not exists waitlist_created_idx on public.waitlist (created_at desc);

alter table public.waitlist enable row level security;
-- No policies on purpose: only the service role (server) can read or write.
revoke all on public.waitlist from anon, authenticated;
