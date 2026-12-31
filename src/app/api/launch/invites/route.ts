import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { inviteRows } from "@/lib/waitlistInvites";
import { LAUNCH_AT_MS } from "@/lib/waitlistMode";

/**
 * Launch invites. Vercel runs this every night (see vercel.json). From launch time (midnight in
 * Lagos on 1 January 2027) it emails a personal invite to everyone on the waitlist who hasn't had
 * one yet. The link opens /install with their invite and their ambassador's code.
 * Anyone whose email fails is put back, so the next run tries them again.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const LAUNCH_AT = process.env.LAUNCH_AT ? Date.parse(process.env.LAUNCH_AT) : LAUNCH_AT_MS;
const BUDGET_MS = 260_000;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  if (Date.now() < LAUNCH_AT) return Response.json({ ok: true, skipped: "Before launch time." });

  const db = getAdminSupabase();
  const started = Date.now();
  let invited = 0, emailed = 0, failed = 0, streak = 0;
  const errors = new Set<string>();

  while (Date.now() - started < BUDGET_MS) {
    const { data, error } = await db
      .from("waitlist")
      .select("id, email, full_name, invite_token, ref_code")
      .is("invited_at", null)
      .order("created_at", { ascending: true })
      .limit(10);
    if (error) return Response.json({ ok: false, error: error.message, invited, emailed, failed }, { status: 500 });
    if (!data?.length) break;

    const res = await inviteRows(data);
    invited += res.invited;
    emailed += res.emailed;
    if (!res.success) return Response.json({ ok: false, error: res.error, invited, emailed, failed }, { status: 500 });
    if (res.links.length) {
      // Email didn't go: undo "invited" (keep their link) so the next run tries again.
      failed += res.links.length;
      res.links.forEach((l) => l.error && errors.add(l.error));
      const emails = res.links.map((l) => l.email);
      await db.from("waitlist").update({ invited_at: null }).in("email", emails);
      streak = res.emailed ? 0 : streak + 1;
      if (streak >= 2) break; // probably the daily email limit: stop and try again next run
    } else streak = 0;
  }

  const { count } = await db.from("waitlist").select("id", { count: "exact", head: true }).is("invited_at", null);
  return Response.json({ ok: true, invited, emailed, failed, left: count ?? null, errors: [...errors].slice(0, 3) });
}
