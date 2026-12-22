-- Ambassador passes: 24-hour sign-up links for testers. Run AFTER 20261205_waitlist_invites.sql.
-- Safe to re-run. Only the server (service role) reads or writes passes; an ambassador can read
-- their own row.

create table if not exists public.ambassador_passes (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  label text not null,
  max_uses int not null default 1 check (max_uses between 1 and 500),
  expires_at timestamptz not null,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.ambassador_passes enable row level security;

create table if not exists public.ambassadors (
  id uuid primary key default gen_random_uuid(),
  pass_id uuid not null references public.ambassador_passes(id) on delete cascade,
  user_id uuid unique references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists ambassadors_email_key on public.ambassadors (lower(email));
create index if not exists ambassadors_pass_idx on public.ambassadors (pass_id);
alter table public.ambassadors enable row level security;

drop policy if exists "ambassadors read own" on public.ambassadors;
create policy "ambassadors read own" on public.ambassadors
  for select to authenticated using (user_id = auth.uid());

-- Takes one seat on a pass, safely even when many people sign up at once.
-- Returns 'ok:<row id>', or 'invalid', 'closed', 'full', 'taken'. Server only.
create or replace function public.claim_ambassador_seat(p_token text, p_email text, p_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.ambassador_passes%rowtype;
  used int;
  new_id uuid;
begin
  select * into p from public.ambassador_passes where token = p_token for update;
  if not found then return 'invalid'; end if;
  if p.closed_at is not null or p.expires_at <= now() then return 'closed'; end if;
  if exists (select 1 from public.ambassadors where lower(email) = lower(p_email)) then return 'taken'; end if;
  select count(*) into used from public.ambassadors where pass_id = p.id;
  if used >= p.max_uses then return 'full'; end if;
  insert into public.ambassadors (pass_id, email, full_name)
    values (p.id, lower(trim(p_email)), left(trim(coalesce(p_name, '')), 120))
    returning id into new_id;
  return 'ok:' || new_id;
end;
$$;
revoke execute on function public.claim_ambassador_seat(text, text, text) from public, anon, authenticated;

-- Sign-up check (invite-only): also let in an email that has just claimed a seat on an open pass.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  em text := lower(coalesce(event->'user'->>'email', ''));
begin
  if em <> '' and exists (select 1 from public.waitlist where lower(email) = em and invited_at is not null) then
    return '{}'::jsonb;  -- invited from the waitlist: allow
  end if;
  if em <> '' and exists (
    select 1 from public.ambassadors a join public.ambassador_passes p on p.id = a.pass_id
    where lower(a.email) = em and a.user_id is null and p.closed_at is null and p.expires_at > now()
  ) then
    return '{}'::jsonb;  -- ambassador pass: allow
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Legal Mouse is invite-only for now. Join the waitlist at legal-mouse.vercel.app/waitlist and we''ll email you when your access is ready.'
  ));
end;
$$;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;

-- The signed-in user's ambassador status, for the app to close access on time.
-- Returns no row for normal users and approved ambassadors.
create or replace function public.my_ambassador_status()
returns table (ends_at timestamptz, ended boolean)
language sql
stable
security definer
set search_path = public
as $$
  select least(p.expires_at, coalesce(p.closed_at, p.expires_at)) as ends_at,
         (p.closed_at is not null or p.expires_at <= now()) as ended
  from public.ambassadors a join public.ambassador_passes p on p.id = a.pass_id
  where a.user_id = auth.uid() and a.approved_at is null;
$$;
revoke execute on function public.my_ambassador_status() from public, anon;
grant execute on function public.my_ambassador_status() to authenticated;
