-- Campus Race: pre-race sign-ups count as Waiting (nobody has opened the app before launch).
-- Replaces 20270105 (safe whether or not that file was run). Safe to run more than once.

alter table public.race_ambassadors add column if not exists pre_race_joined integer not null default 0;
alter table public.race_ambassadors add column if not exists pre_race_waiting integer not null default 0;

-- Schools whose ambassador isn't on the race yet: their pre-race sign-ups wait here until the admin
-- gives them to an ambassador.
create table if not exists public.race_school_signups (
  school text primary key,
  signups integer not null,
  given_to uuid references public.race_ambassadors (user_id) on delete set null,
  given_at timestamptz
);
alter table public.race_school_signups enable row level security; -- no policies: admin (server) only

-- Counts. Waiting now also includes the pre-race sign-ups.
create or replace function public.race_counts()
returns table (user_id uuid, joined bigint, waiting bigint, today bigint)
language sql stable security definer set search_path = public as $$
  select a.user_id,
         (select count(*) from public.race_referrals r where r.ambassador_id = a.user_id and r.removed_at is null
            and r.activated_at is not null and r.activated_at <= public.race_ends_at()),
         a.pre_race_waiting
         + (select count(*) from public.race_referrals r where r.ambassador_id = a.user_id and r.removed_at is null and r.activated_at is null)
           + (select count(*) from public.waitlist w where upper(w.ref_code) = a.code
                and not exists (select 1 from auth.users u where lower(u.email) = lower(w.email))),
         (select count(*) from public.race_referrals r where r.ambassador_id = a.user_id and r.removed_at is null
            and r.activated_at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos')
    from public.race_ambassadors a
   where a.status in ('approved', 'paused');
$$;
revoke all on function public.race_counts() from public, anon, authenticated;
grant execute on function public.race_counts() to service_role;

-- Leaderboard: everyone, ordered by Joined, then Waiting.
drop function if exists public.race_leaderboard(int);
create function public.race_leaderboard(p_limit int default 10)
returns table (rank bigint, name text, school text, joined bigint, waiting bigint, is_me boolean)
language sql stable security definer set search_path = public as $$
  with c as (
    select a.user_id, a.school, a.approved_at, k.joined, k.waiting,
           coalesce(nullif(btrim(p.full_name), ''), 'Ambassador') as full_name
      from public.race_ambassadors a
      join public.race_counts() k on k.user_id = a.user_id
      left join public.profiles p on p.id = a.user_id
     where a.status = 'approved'
  )
  select row_number() over (order by joined desc, waiting desc, approved_at),
         split_part(full_name, ' ', 1) || coalesce(' ' || nullif(left(split_part(full_name, ' ', 2), 1), '') || '.', ''),
         school, joined, waiting, (user_id = auth.uid())
    from c order by joined desc, waiting desc, approved_at limit greatest(1, least(p_limit, 300));
$$;
revoke all on function public.race_leaderboard(int) from public;
grant execute on function public.race_leaderboard(int) to anon, authenticated, service_role;

-- My own race status, same order.
drop function if exists public.race_me();
create function public.race_me()
returns table (status text, code text, school text, rank bigint, total_ambassadors bigint,
               joined bigint, waiting bigint, today bigint, next_name text, next_joined bigint, next_waiting bigint)
language sql stable security definer set search_path = public as $$
  with board as (
    select a.user_id, a.approved_at, k.joined, k.waiting, k.today,
           row_number() over (order by k.joined desc, k.waiting desc, a.approved_at) as rk,
           split_part(coalesce(nullif(btrim(p.full_name), ''), 'Ambassador'), ' ', 1) as first
      from public.race_ambassadors a
      join public.race_counts() k on k.user_id = a.user_id
      left join public.profiles p on p.id = a.user_id
     where a.status in ('approved', 'paused')
  ), me as (select * from board where user_id = auth.uid())
  select a.status, a.code, a.school, me.rk, (select count(*) from board),
         me.joined, me.waiting, me.today,
         (select b.first from board b where b.rk = me.rk - 1),
         (select b.joined from board b where b.rk = me.rk - 1),
         (select b.waiting from board b where b.rk = me.rk - 1)
    from public.race_ambassadors a left join me on true
   where a.user_id = auth.uid();
$$;
revoke all on function public.race_me() from public, anon;
grant execute on function public.race_me() to authenticated;

-- Admin list: add the pre-race number.
drop function if exists public.race_admin_list();
create function public.race_admin_list()
returns table (user_id uuid, full_name text, email text, student_id text, code text, school text, level text,
               whatsapp text, status text, source text, applied_at timestamptz, approved_at timestamptz,
               joined bigint, waiting bigint, today bigint, top_device_count bigint, pre_race bigint)
language sql stable security definer set search_path = public as $$
  select a.user_id, coalesce(p.full_name, ''), u.email::text, p.student_id, a.code, a.school, a.level, a.whatsapp,
         a.status, a.source, a.applied_at, a.approved_at,
         coalesce(k.joined, 0), coalesce(k.waiting, 0), coalesce(k.today, 0),
         coalesce((select max(n) from (select count(*) as n from public.race_referrals r
                    where r.ambassador_id = a.user_id and r.removed_at is null and r.device_id is not null
                    group by r.device_id) d), 0),
         a.pre_race_waiting::bigint
    from public.race_ambassadors a
    left join auth.users u on u.id = a.user_id
    left join public.profiles p on p.id = a.user_id
    left join public.race_counts() k on k.user_id = a.user_id;
$$;
revoke all on function public.race_admin_list() from public, anon, authenticated;
grant execute on function public.race_admin_list() to service_role;

-- Admin: give a school's pre-race sign-ups to an ambassador (server only).
create or replace function public.race_give_school(p_school text, p_ambassador uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  select signups into n from public.race_school_signups where school = p_school and given_to is null for update;
  if n is null then raise exception 'That school has already been given out.'; end if;
  update public.race_ambassadors set pre_race_waiting = pre_race_waiting + n where user_id = p_ambassador;
  if not found then raise exception 'Ambassador not found.'; end if;
  update public.race_school_signups set given_to = p_ambassador, given_at = now() where school = p_school;
  return n;
end $$;
revoke all on function public.race_give_school(text, uuid) from public, anon, authenticated;
grant execute on function public.race_give_school(text, uuid) to service_role;

-- Move any numbers from 20270105 (Joined) to Waiting, then set the 13 ambassadors' numbers.
update public.race_ambassadors set pre_race_joined = 0 where pre_race_joined <> 0;
update public.race_ambassadors a set pre_race_waiting = v.n
from (values
  ('CHARLES-UNIZIK', 81), ('AKINNUBI-ALHIKMA', 41), ('AKANYA-AJAYICR', 20), ('PRECIOUS-PAAU', 20),
  ('ROSEMARY-NEWGATE', 16), ('DORCAS-KOLADAI', 8), ('IBUKUN-OSUNSTA', 6), ('AKINBODE-ELIZADE', 5),
  ('TAMUNOIBIMIE-RIVERSS', 4), ('FAVOUR-NILEUNI', 4), ('DAVIDA-ABU', 2), ('AISHA-ELAMINU', 2), ('GLORIA-OAU', 2)
) as v(code, n)
where a.code = v.code and a.pre_race_waiting = 0;

-- The 19 schools whose ambassador isn't on the race yet.
insert into public.race_school_signups (school, signups) values
  ('Veritas University', 36), ('University of Uyo', 7), ('Kogi State University', 3),
  ('Moses Orshio Adasu University', 3), ('Chukwuemeka Odumegwu Ojukwu University', 2),
  ('Federal University Lokoja', 2), ('University of Calabar', 2), ('Alex Ekwueme Federal University', 1),
  ('Ambrose Alli University', 1), ('Ekiti State University', 1), ('Elizabeth University', 1),
  ('Godfrey Okoye University', 1), ('Imo State University', 1), ('Kwara State University', 1),
  ('McPherson University', 1), ('Nasarawa State University, Keffi', 1), ('Sam Maris University', 1),
  ('Spiritan University, Nneochi', 1), ('University of Maiduguri', 1)
on conflict (school) do nothing;

-- Check: 13 ambassadors adding up to 211 in Waiting.
select code, school, pre_race_waiting from public.race_ambassadors where pre_race_waiting > 0 order by pre_race_waiting desc;
