import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { pushConfigured } from "@/lib/pushServer";

type Sub = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

/** Saves this phone so it can receive notifications. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!pushConfigured()) return Response.json({ error: "Phone notifications aren't set up yet." }, { status: 503 });

  const { subscription } = (await req.json().catch(() => ({}))) as { subscription?: Sub };
  const endpoint = subscription?.endpoint;
  const p256dh = subscription?.keys?.p256dh;
  const auth = subscription?.keys?.auth;
  if (!endpoint || !/^https:\/\//.test(endpoint) || !p256dh || !auth) {
    return Response.json({ error: "Invalid subscription." }, { status: 400 });
  }

  const db = getAdminSupabase();
  const { error } = await db
    .from("push_subscriptions")
    .upsert({ user_id: user.id, endpoint, p256dh, auth }, { onConflict: "endpoint" });
  if (error) {
    console.error("Saving push subscription failed:", error.message);
    return Response.json({ error: "Couldn't save this phone. Please try again." }, { status: 500 });
  }
  // Make sure the student has a settings row (all on, reminder at 7 PM).
  await db.from("notification_prefs").upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
  return Response.json({ ok: true });
}

/** Forgets this phone. */
export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (endpoint) await getAdminSupabase().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", user.id);
  return Response.json({ ok: true });
}
