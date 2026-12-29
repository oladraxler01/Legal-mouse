-- Community names: lets signed-in students see each other's public details (name, year,
-- streaks and community stats) without opening up the profiles table.
-- Never returns email, phone, school or student ID. Safe to run more than once.

create or replace function public.public_profiles(p_ids uuid[])
returns table (
  id uuid, full_name text, year_of_study text, current_streak int, longest_streak int,
  contributions int, answers_given int, cases_reviewed int
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.full_name, p.year_of_study::text, p.current_streak::int, p.longest_streak::int,
         p.contributions::int, p.answers_given::int, p.cases_reviewed::int
  from public.profiles p
  where p.id = any (p_ids[1:200]);
$$;

revoke all on function public.public_profiles(uuid[]) from public, anon;
grant execute on function public.public_profiles(uuid[]) to authenticated, service_role;
