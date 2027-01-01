import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { matchSchool } from "@/lib/race";

/**
 * Called the first time a signed-in student opens Legal Mouse (browser or installed app): they count as "joined"
 * for their ambassador. The ambassador is the one whose link or code they used, or, if they used
 * none, the school's first ambassador, from the school they gave on the waitlist (matched by their email).
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const b = await req.json().catch(() => ({}));
  const device = typeof b.device === "string" ? b.device.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64) : null;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 64) || null;
  const db = getAdminSupabase();
  const now = new Date().toISOString();

  // 1. They used an ambassador's link or code.
  const { data, error } = await db
    .from("race_referrals")
    .update({ activated_at: now, device_id: device, ip })
    .eq("user_id", user.id)
    .is("activated_at", null)
    .select("user_id");
  if (error) return Response.json({ ok: false });
  if (data?.length) return Response.json({ ok: true, counted: true });
  const { data: existing } = await db.from("race_referrals").select("user_id").eq("user_id", user.id).maybeSingle();
  if (existing) return Response.json({ ok: true, counted: true }); // already counted before

  // 2. No code: match their email to the waitlist, then their school to that school's ambassador.
  const email = (user.email || "").toLowerCase();
  if (!email) return Response.json({ ok: true, counted: false });
  const { data: w } = await db.from("waitlist").select("institution, ref_code").ilike("email", email).limit(1).maybeSingle();
  const school = matchSchool((w as { institution?: string | null } | null)?.institution);
  if (!school) return Response.json({ ok: true, counted: false });
  // Ambassadors' schools may be spelled differently ("Alhikmah University"), so match those too.
  const { data: ambs } = await db.from("race_ambassadors").select("user_id, code, school, pre_race_waiting, approved_at").eq("status", "approved").order("approved_at", { ascending: true });
  const list = ((ambs || []) as { user_id: string; code: string; school: string; pre_race_waiting: number | null; approved_at: string | null }[]).filter((a) => a.school === school || matchSchool(a.school) === school);
  if (!list.length) {
    // No ambassador for their school yet: keep them under the school until one is given it.
    await db.from("race_school_joins").upsert({ user_id: user.id, school, device_id: device, ip }, { onConflict: "user_id", ignoreDuplicates: true });
    return Response.json({ ok: true, counted: false, held: school });
  }
  // A school can have more than one ambassador. With no link used, the school's first ambassador gets the credit.
  const a = list.find((x) => x.user_id !== user.id);
  if (!a) return Response.json({ ok: true, counted: false });
  const ins = await db.from("race_referrals").insert({ user_id: user.id, ambassador_id: a.user_id, code: a.code, activated_at: now, device_id: device, ip });
  if (ins.error) return Response.json({ ok: true, counted: false });
  await db.from("race_school_joins").delete().eq("user_id", user.id);
  // They were one of the school's pre-race sign-ups: move one from Waiting to Joined.
  if ((a.pre_race_waiting || 0) > 0) await db.from("race_ambassadors").update({ pre_race_waiting: (a.pre_race_waiting || 0) - 1 }).eq("user_id", a.user_id);
  return Response.json({ ok: true, counted: true, by: "school" });
}
