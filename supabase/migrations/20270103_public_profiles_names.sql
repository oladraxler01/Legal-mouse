-- Community names, part 2: a name for everyone, even without a saved profile name.
-- Uses, in order: profile name, the name given at sign-up, then a short name from the email
-- (chidi.eze@gmail.com -> "Chidi"). Never returns the email itself. Safe to run more than once.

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
  select
    u.id,
    coalesce(
      nullif(btrim(p.full_name), ''),
      nullif(btrim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(btrim(u.raw_user_meta_data->>'name'), ''),
      nullif(initcap(btrim(split_part(regexp_replace(split_part(u.email, '@', 1), '[^A-Za-z]+', ' ', 'g'), ' ', 1))), ''),
      'Legal Mouse student'
    ),
    p.year_of_study::text, p.current_streak::int, p.longest_streak::int,
    p.contributions::int, p.answers_given::int, p.cases_reviewed::int
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = any (p_ids[1:200]);
$$;

revoke all on function public.public_profiles(uuid[]) from public, anon;
grant execute on function public.public_profiles(uuid[]) to authenticated, service_role;
