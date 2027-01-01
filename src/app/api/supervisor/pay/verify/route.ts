import { PAY_UNAVAILABLE } from "@/lib/payNotice";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { creditPaystackReference, paystackEnabled } from "@/lib/svBilling";

export const runtime = "nodejs";

/** Called when Paystack sends the student back: verifies the payment server-side and activates access. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { reference } = await req.json().catch(() => ({}));
  if (!reference || typeof reference !== "string") return Response.json({ error: "Missing payment reference." }, { status: 400 });
  if (!paystackEnabled()) return Response.json({ error: PAY_UNAVAILABLE }, { status: 503 });
  const r = await creditPaystackReference(getAdminSupabase(), reference, user.id);
  if (!r.ok) return Response.json({ error: r.error }, { status: 402 });
  return Response.json(r);
}
