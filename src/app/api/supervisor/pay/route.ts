import { getServerSupabase, getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { paystack, paystackEnabled, svPlans, type SvPlanKind } from "@/lib/svBilling";

export const runtime = "nodejs";

/** Plans, prices and the signed-in user's current access. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const supabase = await getServerSupabase();
  const { data: access } = await supabase.from("sv_access").select("kind, expires_at, source").eq("user_id", user.id);
  return Response.json({ plans: svPlans(), online: paystackEnabled(), access: access || [] });
}

/** Starts a Paystack checkout for a plan and returns the payment page URL. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { kind } = (await req.json().catch(() => ({}))) as { kind?: SvPlanKind };
  if (kind !== "student" && kind !== "supervisor") return Response.json({ error: "Choose a plan." }, { status: 400 });
  if (!paystackEnabled()) return Response.json({ error: "Online payment isn't switched on yet. Contact the Legal Mouse team to activate your access." }, { status: 503 });
  if (!user.email) return Response.json({ error: "Your account needs an email address to pay." }, { status: 400 });

  if (kind === "supervisor") {
    const supabase = await getServerSupabase();
    const { data: sup } = await supabase.from("supervisors").select("status").eq("user_id", user.id).maybeSingle();
    if (sup?.status !== "approved") return Response.json({ error: "Your lecturer account must be verified before you can pay." }, { status: 403 });
  }

  const plan = svPlans()[kind];
  const origin = new URL(req.url).origin;
  const init = await paystack<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: user.email,
      amount: plan.priceNgn * 100,
      currency: "NGN",
      callback_url: `${origin}/supervisor/pay/callback`,
      metadata: { user_id: user.id, kind, custom_fields: [{ display_name: "Plan", variable_name: "plan", value: plan.name }] },
    }),
  });
  if (!init.status) return Response.json({ error: init.message || "Couldn't start the payment." }, { status: 502 });
  return Response.json({ url: init.data.authorization_url, reference: init.data.reference });
}
