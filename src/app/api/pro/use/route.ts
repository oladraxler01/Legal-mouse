import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { limitResponse, spendQuota } from "@/lib/pro";

/** Starts an AI Coach session: uses one of this week's free sessions (once per session id). */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { feature, key } = (await req.json().catch(() => ({}))) as { feature?: string; key?: string };
  if (feature !== "coach" || typeof key !== "string" || !/^[\w-]{8,64}$/.test(key)) return Response.json({ error: "Bad request." }, { status: 400 });
  const q = await spendQuota(user.id, "coach", { key });
  if (!q.ok) return limitResponse("coach", q);
  return Response.json(q);
}
