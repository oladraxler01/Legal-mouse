// While waitlist mode is on (the default), nobody can create an account without a personal invite link.
// Set NEXT_PUBLIC_WAITLIST_MODE=off in Vercel to open sign-ups to everyone.
// The real lock is the Supabase "Before User Created" hook (supabase/migrations/20261205_waitlist_invites.sql);
// this flag only controls what the website shows.
export const WAITLIST_MODE = process.env.NEXT_PUBLIC_WAITLIST_MODE !== "off";
export const SIGNUP_HREF = WAITLIST_MODE ? "/waitlist" : "/register";
