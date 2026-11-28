import { getServerSupabase, unauthorizedResponse } from "@/lib/supabaseServer";
import { createCourtToken, livekitConfig } from "@/lib/livekitServer";
import { seatLabel, type TrialDetails } from "@/lib/mockTrial";

/** Issues a LiveKit pass for the courtroom of a mock trial the user has a seat in. */
export async function POST(req: Request) {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorizedResponse();

  if (!livekitConfig()) {
    return Response.json({ error: "Live audio isn't set up yet. Add the LiveKit settings in Vercel." }, { status: 503 });
  }

  const { trialId } = await req.json().catch(() => ({}));
  if (!trialId) return Response.json({ error: "Missing trial." }, { status: 400 });

  const { data, error } = await supabase.rpc("get_mock_trial", { p_trial: trialId, p_code: null });
  const trial = data as TrialDetails | null;
  if (error || !trial) return Response.json({ error: "Trial not found." }, { status: 404 });
  if (!trial.my_seat) return Response.json({ error: "Pick a seat (or join the audience) before entering the courtroom." }, { status: 403 });
  if (trial.status === "ended") return Response.json({ error: "This trial has ended." }, { status: 410 });

  const judgeSeated = trial.seats.some((s) => s.seat === "judge");
  const moderator = trial.my_seat === "judge" || (trial.is_creator && (trial.ai_judge || !judgeSeated));
  const name =
    trial.seats.find((s) => s.user_id === user.id)?.name ||
    trial.audience.find((a) => a.user_id === user.id)?.name ||
    (user.user_metadata?.full_name as string) ||
    "Student";

  const pass = await createCourtToken({
    trialId: trial.id,
    userId: user.id,
    name,
    seat: trial.my_seat,
    seatLabel: seatLabel(trial.case_type, trial.my_seat),
    moderator,
  });
  return Response.json({ ...pass, moderator });
}
