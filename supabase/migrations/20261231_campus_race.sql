-- Campus Race: ambassadors, invite codes, referrals and the leaderboard.
-- Run once in the Supabase SQL Editor (after 20261224_ambassador_passes.sql). Safe to re-run.
-- Ends 31 Jan 2027, 11:59 pm Nigerian time. Prizes: ₦50,000 / ₦30,000 / ₦20,000.

create extension if not exists pgcrypto;

create or replace function public.race_ends_at()
returns timestamptz language sql immutable as $$ select timestamptz '2027-01-31 23:59:59+01' $$;

-- ─── 1. Ambassadors in the race ─────────────────────────────
create table if not exists public.race_ambassadors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text unique,                         -- set when approved, e.g. CHIDI-LAG
  school text not null default '',
  level text,
  whatsapp text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'paused')),
  source text not null default 'applied',   -- applied | admin
  applied_at timestamptz not null default now(),
  approved_at timestamptz
);
alter table public.race_ambassadors enable row level security;
drop policy if exists "race_ambassadors_read_own" on public.race_ambassadors;
create policy "race_ambassadors_read_own" on public.race_ambassadors for select to authenticated using (user_id = auth.uid());
grant select on public.race_ambassadors to authenticated;
-- Students apply with race_apply(); everything else is done by the admin dashboard (service role).

-- ─── 2. Who joined with which code ──────────────────────────
create table if not exists public.race_referrals (
  user_id uuid primary key references auth.users (id) on delete cascade,  -- the new student
  ambassador_id uuid not null references public.race_ambassadors (user_id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  activated_at timestamptz,                -- first time they opened the app
  device_id text,
  ip text,
  removed_at timestamptz                   -- removed by the admin (fake sign-up)
);
create index if not exists race_referrals_amb_idx on public.race_referrals (ambassador_id);
alter table public.race_referrals enable row level security;
-- No policies: only the server reads these.

-- The waitlist remembers the code too, for people who join while sign-up is invite-only.
alter table public.waitlist add column if not exists ref_code text;

-- ─── 3. Credit the ambassador when a new account is made ────
create or replace function public.race_credit_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare c text; a uuid;
begin
  begin
    c := upper(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'ref_code', '')), ''));
    if c is null then
      select upper(ref_code) into c from public.waitlist
       where lower(email) = lower(new.email) and ref_code is not null
       order by created_at limit 1;
    end if;
    if c is null then return new; end if;
    select user_id into a from public.race_ambassadors where code = c and status = 'approved';
    if a is null or a = new.id then return new; end if;
    insert into public.race_referrals (user_id, ambassador_id, code) values (new.id, a, c)
      on conflict (user_id) do nothing;
  exception when others then
    null;  -- a referral problem must never stop someone signing up
  end;
  return new;
end;
$$;
drop trigger if exists race_credit_new_user on auth.users;
create trigger race_credit_new_user after insert on auth.users
  for each row execute function public.race_credit_new_user();

-- ─── 4. Counts ──────────────────────────────────────────────
-- Joined = opened the app before the race ended and not removed. Waiting = signed up (or on the
-- waitlist with the code) but hasn't opened the app yet.
create or replace function public.race_counts()
returns table (user_id uuid, joined bigint, waiting bigint, today bigint)
language sql stable security definer set search_path = public as $$
  select a.user_id,
         (select count(*) from public.race_referrals r where r.ambassador_id = a.user_id and r.removed_at is null
            and r.activated_at is not null and r.activated_at <= public.race_ends_at()),
         (select count(*) from public.race_referrals r where r.ambassador_id = a.user_id and r.removed_at is null and r.activated_at is null)
           + (select count(*) from public.waitlist w where upper(w.ref_code) = a.code
                and not exists (select 1 from auth.users u where lower(u.email) = lower(w.email))),
         (select count(*) from public.race_referrals r where r.ambassador_id = a.user_id and r.removed_at is null
            and r.activated_at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos')
    from public.race_ambassadors a
   where a.status in ('approved', 'paused');
$$;
revoke all on function public.race_counts() from public, anon, authenticated;
grant execute on function public.race_counts() to service_role;

-- Public leaderboard: first name + initial and school only.
drop function if exists public.race_leaderboard(int);
create function public.race_leaderboard(p_limit int default 10)
returns table (rank bigint, name text, school text, joined bigint, is_me boolean)
language sql stable security definer set search_path = public as $$
  with c as (
    select a.user_id, a.school, a.approved_at, k.joined,
           coalesce(nullif(btrim(p.full_name), ''), 'Ambassador') as full_name
      from public.race_ambassadors a
      join public.race_counts() k on k.user_id = a.user_id
      left join public.profiles p on p.id = a.user_id
     where a.status = 'approved'
  )
  select row_number() over (order by joined desc, approved_at),
         split_part(full_name, ' ', 1) || coalesce(' ' || nullif(left(split_part(full_name, ' ', 2), 1), '') || '.', ''),
         school, joined, (user_id = auth.uid())
    from c order by joined desc, approved_at limit greatest(1, least(p_limit, 50));
$$;
revoke all on function public.race_leaderboard(int) from public;
grant execute on function public.race_leaderboard(int) to anon, authenticated, service_role;

create or replace function public.race_total()
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(sum(joined), 0)::bigint from public.race_counts();
$$;
revoke all on function public.race_total() from public;
grant execute on function public.race_total() to anon, authenticated, service_role;

-- My own race status.
create or replace function public.race_me()
returns table (status text, code text, school text, rank bigint, total_ambassadors bigint,
               joined bigint, waiting bigint, today bigint, next_name text, next_joined bigint)
language sql stable security definer set search_path = public as $$
  with board as (
    select a.user_id, a.approved_at, k.joined, k.waiting, k.today,
           row_number() over (order by k.joined desc, a.approved_at) as rk,
           split_part(coalesce(nullif(btrim(p.full_name), ''), 'Ambassador'), ' ', 1) as first
      from public.race_ambassadors a
      join public.race_counts() k on k.user_id = a.user_id
      left join public.profiles p on p.id = a.user_id
     where a.status in ('approved', 'paused')
  ), me as (select * from board where user_id = auth.uid())
  select a.status, a.code, a.school, me.rk, (select count(*) from board),
         me.joined, me.waiting, me.today,
         (select b.first from board b where b.rk = me.rk - 1),
         (select b.joined from board b where b.rk = me.rk - 1)
    from public.race_ambassadors a left join me on true
   where a.user_id = auth.uid();
$$;
revoke all on function public.race_me() from public, anon;
grant execute on function public.race_me() to authenticated;

-- ─── 5. Apply ───────────────────────────────────────────────
create or replace function public.race_apply(p_school text, p_level text, p_whatsapp text)
returns text language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if length(btrim(coalesce(p_school, ''))) < 2 then raise exception 'Please choose your school.'; end if;
  if length(regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g')) < 10 then raise exception 'Please enter your WhatsApp number.'; end if;
  select status into s from public.race_ambassadors where user_id = auth.uid();
  if s in ('approved', 'paused') then return s; end if;
  insert into public.race_ambassadors (user_id, school, level, whatsapp, status, source, applied_at)
  values (auth.uid(), left(btrim(p_school), 120), left(btrim(coalesce(p_level, '')), 40), left(btrim(p_whatsapp), 30), 'pending', 'applied', now())
  on conflict (user_id) do update
    set school = excluded.school, level = excluded.level, whatsapp = excluded.whatsapp, status = 'pending', applied_at = now();
  return 'pending';
end;
$$;
revoke all on function public.race_apply(text, text, text) from public, anon;
grant execute on function public.race_apply(text, text, text) to authenticated;

-- Admin: every ambassador with counts (server only).
create or replace function public.race_admin_list()
returns table (user_id uuid, full_name text, email text, student_id text, code text, school text, level text,
               whatsapp text, status text, source text, applied_at timestamptz, approved_at timestamptz,
               joined bigint, waiting bigint, today bigint, top_device_count bigint)
language sql stable security definer set search_path = public as $$
  select a.user_id, coalesce(p.full_name, ''), u.email::text, p.student_id, a.code, a.school, a.level, a.whatsapp,
         a.status, a.source, a.applied_at, a.approved_at,
         coalesce(k.joined, 0), coalesce(k.waiting, 0), coalesce(k.today, 0),
         coalesce((select max(n) from (select count(*) as n from public.race_referrals r
                    where r.ambassador_id = a.user_id and r.removed_at is null and r.device_id is not null
                    group by r.device_id) d), 0)
    from public.race_ambassadors a
    left join auth.users u on u.id = a.user_id
    left join public.profiles p on p.id = a.user_id
    left join public.race_counts() k on k.user_id = a.user_id;
$$;
revoke all on function public.race_admin_list() from public, anon, authenticated;
grant execute on function public.race_admin_list() to service_role;

create or replace function public.race_admin_referrals(p_ambassador uuid)
returns table (user_id uuid, full_name text, email text, created_at timestamptz, activated_at timestamptz,
               device_id text, device_count bigint, removed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.user_id, coalesce(p.full_name, ''), u.email::text, r.created_at, r.activated_at, r.device_id,
         case when r.device_id is null then 0 else
           (select count(*) from public.race_referrals x where x.ambassador_id = r.ambassador_id and x.device_id = r.device_id and x.removed_at is null) end,
         r.removed_at
    from public.race_referrals r
    left join auth.users u on u.id = r.user_id
    left join public.profiles p on p.id = r.user_id
   where r.ambassador_id = p_ambassador
   order by r.created_at desc;
$$;
revoke all on function public.race_admin_referrals(uuid) from public, anon, authenticated;
grant execute on function public.race_admin_referrals(uuid) to service_role;

-- Tell the student when they're approved.
create or replace function public.race_notify_approved()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    begin
      insert into public.notifications (user_id, type, body, link, actor_name)
      values (new.user_id, 'race', 'approved you as a Campus Race ambassador. Your code is ' || coalesce(new.code, '') || '.', '/race', 'Legal Mouse');
    exception when others then null;
    end;
  end if;
  return null;
end;
$$;
drop trigger if exists race_notify_approved on public.race_ambassadors;
create trigger race_notify_approved after insert or update on public.race_ambassadors
  for each row execute function public.race_notify_approved();
