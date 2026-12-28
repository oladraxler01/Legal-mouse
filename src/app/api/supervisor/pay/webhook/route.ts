import { createHmac, timingSafeEqual } from "node:crypto";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { creditPaystackReference, paystackEnabled } from "@/lib/svBilling";
import { creditProReference, isProReference } from "@/lib/proBilling";
import { creditCourseReference, isCourseReference } from "@/lib/courseBilling";

export const runtime = "nodejs";

/**
 * Paystack webhook for Project Supervisor, Legal Mouse Pro and extra courses (set the URL in Paystack: Settings → API Keys & Webhooks → /api/supervisor/pay/webhook).
 * Credits access even if the student closes the tab before returning. Signed with the secret key.
 */
export async function POST(req: Request) {
  if (!paystackEnabled()) return new Response("disabled", { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get("x-paystack-signature") || "";
  const expected = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY as string).update(raw).digest("hex");
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return new Response("bad signature", { status: 401 });

  const event = JSON.parse(raw) as { event?: string; data?: { reference?: string } };
  if (event.event === "charge.success" && event.data?.reference) {
    // Re-verify with Paystack rather than trusting the payload.
    const ref = event.data.reference;
    if (isProReference(ref)) await creditProReference(getAdminSupabase(), ref);
    else if (isCourseReference(ref)) await creditCourseReference(getAdminSupabase(), ref);
    else await creditPaystackReference(getAdminSupabase(), ref);
  }
  return new Response("ok");
}
