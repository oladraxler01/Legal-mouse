-- Legal Mouse staff (fellow admins). Anyone whose email is in lm_staff gets, in the student app:
-- Pro with no end date, every course, the Project Supervisor, no AI limits, and sign-up without
-- a waitlist invite. Add or remove people with:
--   insert into public.lm_staff (email) values ('name@example.com') on conflict do nothing;
--   delete from public.lm_staff where email = 'name@example.com';
-- (Removing someone does not end their Pro; delete their row in pro_access too if needed.)

create table if not exists public.lm_staff (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);
alter table public.lm_staff enable row level security; -- no policies: server and SQL only

create or replace function public.is_lm_staff(p_user uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from auth.users u join public.lm_staff s on s.email = lower(u.email) where u.id = p_user
  );
$$;
revoke all on function public.is_lm_staff(uuid) from public, anon;
grant execute on function public.is_lm_staff(uuid) to authenticated, service_role;

-- Pro with no end date for staff who already have accounts...
insert into public.pro_access (user_id, expires_at, plan, source, note, updated_at)
select u.id, '2099-12-31'::timestamptz, null, 'admin', 'Legal Mouse staff', now()
from auth.users u join public.lm_staff s on s.email = lower(u.email)
on conflict (user_id) do update set expires_at = '2099-12-31'::timestamptz, source = 'admin', note = 'Legal Mouse staff', updated_at = now();

-- ...and for staff when they sign up later.
create or replace function public.lm_staff_on_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.lm_staff where email = lower(new.email)) then
    insert into public.pro_access (user_id, expires_at, plan, source, note, updated_at)
    values (new.id, '2099-12-31'::timestamptz, null, 'admin', 'Legal Mouse staff', now())
    on conflict (user_id) do update set expires_at = '2099-12-31'::timestamptz, source = 'admin', note = 'Legal Mouse staff', updated_at = now();
  end if;
  return new;
end $$;
drop trigger if exists lm_staff_on_signup on auth.users;
create trigger lm_staff_on_signup after insert on auth.users for each row execute function public.lm_staff_on_signup();

-- Project Supervisor: staff have access.
create or replace function public.has_sv_access(p_kind text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sv_access where user_id = auth.uid() and kind = p_kind and expires_at > now())
      or public.is_lm_staff(auth.uid());
$$;

-- AI limits: staff have none.
create or replace function public.use_ai_quota(
  p_user uuid, p_feature text, p_limit integer, p_period text,
  p_amount integer default 1, p_key text default null, p_pro_limit integer default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_period text := public.lm_period(p_period);
  v_staff boolean := public.is_lm_staff(p_user);
  v_pro boolean := v_staff or exists (select 1 from public.pro_access where user_id = p_user and expires_at > now());
  v_limit integer := case when v_staff then null when v_pro then p_pro_limit else p_limit end;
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

-- Sign-up: staff don't need a waitlist invite.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  em text := lower(coalesce(event->'user'->>'email', ''));
begin
  if em <> '' and exists (select 1 from public.lm_staff where email = em) then
    return '{}'::jsonb;  -- Legal Mouse staff: allow
  end if;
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
grant select on public.lm_staff to supabase_auth_admin;
