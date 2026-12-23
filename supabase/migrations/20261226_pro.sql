-- Legal Mouse Pro: who has Pro, Paystack payments, and free-plan usage counters.
-- Safe to run more than once.

create table if not exists public.pro_access (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  plan       text,                       -- 'monthly' | 'yearly' | null when given by an admin
  source     text not null default 'paystack', -- 'paystack' | 'admin'
  note       text,
  updated_at timestamptz not null default now()
);
alter table public.pro_access enable row level security;
drop policy if exists "pro_access read own" on public.pro_access;
create policy "pro_access read own" on public.pro_access for select using (auth.uid() = user_id);

create table if not exists public.pro_payments (
  reference   text primary key,           -- Paystack reference: credited once only
  user_id     uuid not null references auth.users (id) on delete cascade,
  plan        text not null,
  amount_kobo integer not null,
  created_at  timestamptz not null default now()
);
alter table public.pro_payments enable row level security;
drop policy if exists "pro_payments read own" on public.pro_payments;
create policy "pro_payments read own" on public.pro_payments for select using (auth.uid() = user_id);

-- One row per person, feature and day/week. Days and weeks are in Nigeria time.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  feature text not null,
  period  text not null,                  -- e.g. 'd:2026-12-26' or 'w:2026-12-21'
  used    integer not null default 0,
  keys    text[] not null default '{}',   -- session ids already counted (Coach)
  primary key (user_id, feature, period)
);
alter table public.ai_usage enable row level security;
drop policy if exists "ai_usage read own" on public.ai_usage;
create policy "ai_usage read own" on public.ai_usage for select using (auth.uid() = user_id);

create or replace function public.lm_period(p_period text)
returns text language sql stable as $$
  select case when p_period = 'week'
    then 'w:' || to_char(date_trunc('week', (now() at time zone 'Africa/Lagos'))::date, 'YYYY-MM-DD')
    else 'd:' || to_char((now() at time zone 'Africa/Lagos')::date, 'YYYY-MM-DD') end;
$$;

/*
 * Uses up p_amount of an allowance, atomically.
 * p_limit is the free allowance; p_pro_limit is the Pro allowance (null = no limit for Pro).
 * p_key: count each key once (a Coach session id), so repeat calls in one session are free.
 * Returns { ok, pro, used, limit }. Server only (service role).
 */
create or replace function public.use_ai_quota(
  p_user uuid, p_feature text, p_limit integer, p_period text,
  p_amount integer default 1, p_key text default null, p_pro_limit integer default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_period text := public.lm_period(p_period);
  v_pro boolean := exists (select 1 from public.pro_access where user_id = p_user and expires_at > now());
  v_limit integer := case when v_pro then p_pro_limit else p_limit end;
  v_row public.ai_usage;
begin
  insert into public.ai_usage (user_id, feature, period) values (p_user, p_feature, v_period)
    on conflict (user_id, feature, period) do nothing;
  select * into v_row from public.ai_usage where user_id = p_user and feature = p_feature and period = v_period for update;

  if p_key is not null and p_key = any (v_row.keys) then
    return jsonb_build_object('ok', true, 'pro', v_pro, 'used', v_row.used, 'limit', v_limit);
  end if;
  if v_limit is not null and v_row.used + p_amount > v_limit then
    return jsonb_build_object('ok', false, 'pro', v_pro, 'used', v_row.used, 'limit', v_limit);
  end if;

  update public.ai_usage
     set used = used + p_amount,
         keys = case when p_key is null then keys else (keys || p_key)[greatest(1, cardinality(keys) - 48):] end
   where user_id = p_user and feature = p_feature and period = v_period;
  return jsonb_build_object('ok', true, 'pro', v_pro, 'used', v_row.used + p_amount, 'limit', v_limit);
end $$;

revoke all on function public.use_ai_quota(uuid, text, integer, text, integer, text, integer) from public, anon, authenticated;
grant execute on function public.use_ai_quota(uuid, text, integer, text, integer, text, integer) to service_role;

/** Adds months of Pro on top of whatever is left (or from now). Server only. */
create or replace function public.grant_pro(p_user uuid, p_months integer, p_plan text, p_source text, p_note text default null)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_until timestamptz;
begin
  insert into public.pro_access (user_id, expires_at, plan, source, note, updated_at)
  values (p_user, now() + make_interval(months => p_months), p_plan, p_source, p_note, now())
  on conflict (user_id) do update
    set expires_at = greatest(pro_access.expires_at, now()) + make_interval(months => p_months),
        plan = coalesce(excluded.plan, pro_access.plan),
        source = excluded.source,
        note = coalesce(excluded.note, pro_access.note),
        updated_at = now()
  returning expires_at into v_until;
  return v_until;
end $$;

revoke all on function public.grant_pro(uuid, integer, text, text, text) from public, anon, authenticated;
grant execute on function public.grant_pro(uuid, integer, text, text, text) to service_role;
