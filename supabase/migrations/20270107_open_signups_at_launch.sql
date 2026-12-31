-- Launch: sign-up opens to everyone at midnight in Lagos on 1 January 2027 (23:00 UTC, 31 Dec 2026).
-- Run this once, any time before launch. Until that moment the invite-only rules stay exactly as they are
-- (staff, waitlist invites, ambassador passes); from that moment anyone can create an account.
-- Safe to run more than once.

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  em text := lower(coalesce(event->'user'->>'email', ''));
begin
  if now() >= timestamptz '2026-12-31 23:00:00+00' then
    return '{}'::jsonb;  -- launched: everyone can sign up
  end if;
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
    'message', 'Legal Mouse is invite-only until midnight on 1 January 2027. Join the waitlist at legal-mouse.app/waitlist and we''ll email you when your access is ready.'
  ));
end;
$$;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;

-- Check: shows "invite-only now, opens at launch" before midnight, and "open" after.
select case when now() >= timestamptz '2026-12-31 23:00:00+00' then 'Sign-up is OPEN to everyone'
            else 'Invite-only now. Opens automatically at 00:00 on 1 January (Lagos time)' end as status;
