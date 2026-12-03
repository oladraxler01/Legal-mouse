import { createClient } from "@supabase/supabase-js";

/** Service-role client for server routes only (bypasses row level security). Never import into client code. */
export function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase service role credentials.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
