import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { limitResponse, spendQuota, voicePausedResponse } from "@/lib/pro";

/** Sent once a minute during a voice call: uses one more minute of today's call time. */
const TICK_SECONDS = 60;

export async function POST() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const paused = await voicePausedResponse();
  if (paused) return paused;
  const q = await spendQuota(user.id, "voice", { amount: TICK_SECONDS });
  if (!q.ok) return limitResponse("voice", q);
  return Response.json(q);
}
