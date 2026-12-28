import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { getPrefs, payloadFor, pushConfigured, sendPushToUser } from "@/lib/pushServer";

/**
 * Called by the database when a notification is created (see 20261223_phone_notifications.sql).
 * It only ever sends a notification that exists, is recent, and hasn't been sent, so calling it
 * from anywhere else does nothing harmful.
 */
export async function POST(req: Request) {
  if (!pushConfigured()) return Response.json({ skipped: "not configured" });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Missing id." }, { status: 400 });

  const db = getAdminSupabase();
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  // Claim it first so it is sent once, even if this is called twice.
  const { data: rows } = await db
    .from("notifications")
    .update({ pushed_at: new Date().toISOString() })
    .eq("id", id)
    .is("pushed_at", null)
    .gte("created_at", since)
    .select("id, user_id, type, body, link, actor_name");
  const n = rows?.[0] as { id: string; user_id: string; type: string; body: string; link: string | null; actor_name: string | null } | undefined;
  if (!n) return Response.json({ skipped: "already sent or not found" });

  const { pref, payload } = payloadFor(n);
  const prefs = pref ? await getPrefs(n.user_id) : null;
  if (pref && prefs && !prefs[pref]) return Response.json({ skipped: "turned off" });

  const sent = await sendPushToUser(n.user_id, payload);
  return Response.json({ sent });
}
