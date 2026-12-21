import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { DEFAULT_PREFS, lagosNow, pushConfigured, sendPushToUser } from "@/lib/pushServer";

export const maxDuration = 60;

/**
 * Sends the daily study reminder to everyone whose chosen hour is now (Nigerian time).
 * Run hourly by the database (pg_cron). Each student gets at most one reminder a day,
 * so extra calls do nothing.
 */
async function run() {
  if (!pushConfigured()) return Response.json({ skipped: "not configured" });
  const db = getAdminSupabase();
  const { hour, date } = lagosNow();

  const { data: due } = await db
    .from("notification_prefs")
    .select("user_id, skip_if_studied, last_reminder_on")
    .eq("daily", true)
    .eq("reminder_hour", hour)
    .or(`last_reminder_on.is.null,last_reminder_on.lt.${date}`)
    .limit(2000);

  let sent = 0;
  for (const p of (due || []) as { user_id: string; skip_if_studied: boolean; last_reminder_on: string | null }[]) {
    // Claim today's reminder first so a second run can't send it again.
    const { data: claimed } = await db
      .from("notification_prefs")
      .update({ last_reminder_on: date })
      .eq("user_id", p.user_id)
      .or(`last_reminder_on.is.null,last_reminder_on.lt.${date}`)
      .select("user_id");
    if (!claimed?.length) continue;

    const [{ data: profile }, { data: last }] = await Promise.all([
      db.from("profiles").select("current_streak, last_active_date").eq("id", p.user_id).maybeSingle(),
      db.from("user_activity").select("title, href").eq("user_id", p.user_id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const studiedToday = profile?.last_active_date === date;
    if ((p.skip_if_studied ?? DEFAULT_PREFS.skip_if_studied) && studiedToday) continue;

    const streak = profile?.current_streak || 0;
    const title = studiedToday
      ? "Nice work today 👏"
      : streak > 0
      ? `Keep your ${streak}-day streak 🔥`
      : "Time for a quick study session 📚";
    const body = last?.title
      ? `Pick up “${String(last.title).slice(0, 60)}” where you stopped.`
      : "Ten minutes on Legal Mouse today makes exam season easier.";
    sent += await sendPushToUser(p.user_id, { title, body, url: last?.href || "/dashboard", tag: "daily-reminder" });
  }
  return Response.json({ hour, date, due: due?.length || 0, sent });
}

export const GET = run;
export const POST = run;
