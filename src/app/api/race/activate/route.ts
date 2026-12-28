import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";

/** Marks a referred student as "joined" the first time they open the app, with their device for fraud checks. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const b = await req.json().catch(() => ({}));
  const device = typeof b.device === "string" ? b.device.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64) : null;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 64) || null;
  const { data, error } = await getAdminSupabase()
    .from("race_referrals")
    .update({ activated_at: new Date().toISOString(), device_id: device, ip })
    .eq("user_id", user.id)
    .is("activated_at", null)
    .select("user_id");
  // No referral (or the race tables aren't set up yet): nothing to do.
  if (error) return Response.json({ ok: false });
  return Response.json({ ok: true, counted: (data?.length ?? 0) > 0 });
}
