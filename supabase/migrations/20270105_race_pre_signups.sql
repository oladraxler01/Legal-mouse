-- Campus Race: sign-ups each ambassador brought in before the race started (counted by school),
-- added on top of the people who joined with their code. Safe to run more than once.

alter table public.race_ambassadors add column if not exists pre_race_joined integer not null default 0;

-- Joined now = pre-race sign-ups + people who joined with the code and opened the app.
create or replace function public.race_counts()
returns table (user_id uuid, joined bigint, waiting bigint, today bigint)
language sql stable security definer set search_path = public as $$
  select a.user_id,
         a.pre_race_joined
         + (select count(*) from public.race_referrals r where r.ambassador_id = a.user_id and r.removed_at is null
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

-- Pre-race sign-ups from the school list (31 Dec 2026), by ambassador code.
update public.race_ambassadors a set pre_race_joined = v.n
from (values
  ('CHARLES-UNIZIK', 81),
  ('AKINNUBI-ALHIKMA', 41),
  ('AKANYA-AJAYICR', 20),
  ('PRECIOUS-PAAU', 20),
  ('ROSEMARY-NEWGATE', 16),
  ('DORCAS-KOLADAI', 8),
  ('IBUKUN-OSUNSTA', 6),
  ('AKINBODE-ELIZADE', 5),
  ('TAMUNOIBIMIE-RIVERSS', 4),
  ('FAVOUR-NILEUNI', 4),
  ('DAVIDA-ABU', 2),
  ('AISHA-ELAMINU', 2),
  ('GLORIA-OAU', 2)
) as v(code, n)
where a.code = v.code;

-- Check: should list 13 ambassadors adding up to 211.
select code, school, pre_race_joined from public.race_ambassadors where pre_race_joined > 0 order by pre_race_joined desc;
