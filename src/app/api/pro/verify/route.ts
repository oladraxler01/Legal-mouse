import { PAY_UNAVAILABLE } from "@/lib/payNotice";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { paystackEnabled } from "@/lib/svBilling";
import { creditProReference, isProReference } from "@/lib/proBilling";

export const runtime = "nodejs";

/** Paystack sends the student back here: confirm the payment with Paystack and switch Pro on. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { reference } = await req.json().catch(() => ({}));
  if (typeof reference !== "string" || !isProReference(reference)) return Response.json({ error: "Missing payment reference." }, { status: 400 });
  if (!paystackEnabled()) return Response.json({ error: PAY_UNAVAILABLE }, { status: 503 });
  const r = await creditProReference(getAdminSupabase(), reference, user.id);
  if (!r.ok) return Response.json({ error: r.error }, { status: 402 });
  return Response.json(r);
}
