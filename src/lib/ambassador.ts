import { createClient } from "@supabase/supabase-js";

/** Service-role client for ambassador passes (server only). */
export function ambassadorAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase credentials.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const PASS_HOURS = 24;
export const isPassToken = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(t);

export type PassRow = { id: string; token: string; label: string; max_uses: number; expires_at: string; closed_at: string | null; created_at: string };
export type PassState = "open" | "closed" | "full" | "invalid";

/** When a pass stops working: the earlier of its 24-hour end and an early close. */
export function passEndsAt(p: Pick<PassRow, "expires_at" | "closed_at">) {
  const end = Date.parse(p.expires_at);
  return p.closed_at ? Math.min(end, Date.parse(p.closed_at)) : end;
}
