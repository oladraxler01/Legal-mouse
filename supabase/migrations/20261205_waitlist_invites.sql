-- Waitlist invites: personal sign-up links, and a database check so only invited emails can
-- create an account while Legal Mouse is invite-only. Run AFTER 20261204_waitlist.sql. Safe to re-run.
--
-- AFTER RUNNING THIS, switch the check on in Supabase:
--   Authentication -> Hooks -> "Before User Created" -> Add hook -> Postgres function ->
--   schema "public", function "hook_before_user_created" -> Create.
-- To open sign-ups to everyone later, just disable that hook.

alter table public.waitlist add column if not exists invite_token text;
create unique index if not exists waitlist_invite_token_key on public.waitlist (invite_token) where invite_token is not null;

-- Called by Supabase Auth before every new account is created (email, Google, etc.).
-- Existing users are unaffected; only creating NEW accounts is checked.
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
    return '{}'::jsonb;  -- invited: allow
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Legal Mouse is invite-only for now. Join the waitlist at legal-mouse.vercel.app/waitlist and we''ll email you when your access is ready.'
  ));
end;
$$;

-- Only Supabase Auth may call the hook.
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;
