// Sign-up is invite-only until launch: midnight in Lagos on 1 January 2027 (23:00 UTC on 31 Dec).
// From then on anyone can sign up, with no change needed. Set NEXT_PUBLIC_WAITLIST_MODE=off in
// Vercel to open sign-ups earlier.
// The real lock is the Supabase "Before User Created" hook (supabase/migrations/20270107_open_signups_at_launch.sql
// opens it at the same moment); this file only controls what the website does.
export const LAUNCH_AT_MS = Date.parse("2026-12-31T23:00:00Z");

/** True while sign-up is invite-only. Checked on every request, so it switches off at launch by itself. */
export function isWaitlistMode() {
  // Legal Mouse is open to everyone now: the waitlist is switched off for good.
  return false;
}

// For button labels on pages built ahead of time. The proxy sends /waitlist to /register after launch,
// so these links still work if a page was built before midnight.
export const WAITLIST_MODE = isWaitlistMode();
export const SIGNUP_HREF = WAITLIST_MODE ? "/waitlist" : "/register";
