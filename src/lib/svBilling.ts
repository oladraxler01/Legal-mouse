import type { SupabaseClient } from "@supabase/supabase-js";

export type SvPlanKind = "student" | "supervisor";

export interface SvPlan {
  kind: SvPlanKind;
  name: string;
  priceNgn: number;
  months: number;
  features: string[];
}

const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : d;
};

/** Prices are set in Vercel env vars (SV_STUDENT_PRICE_NGN, SV_SUPERVISOR_PRICE_NGN); defaults: ₦15,000 student, ₦15,000 lecturer. */
export function svPlans(): Record<SvPlanKind, SvPlan> {
  return {
    student: {
      kind: "student",
      name: "Project Supervisor: Final-year student",
      priceNgn: num(process.env.SV_STUDENT_PRICE_NGN, 15000),
      months: num(process.env.SV_STUDENT_MONTHS, 12),
      features: [
        "AI supervision of your proposal and every chapter",
        "NALT citation and formatting checks",
        "Version tracking of every correction",
        "Link your lecturer to follow and approve chapters",
      ],
    },
    supervisor: {
      kind: "supervisor",
      name: "Project Supervisor: Lecturer",
      priceNgn: num(process.env.SV_SUPERVISOR_PRICE_NGN, 15000),
      months: num(process.env.SV_SUPERVISOR_MONTHS, 12),
      features: [
        "Supervise all your students in one dashboard",
        "Read each chapter with its AI report",
        "Comment, approve or return chapters",
        "Set instructions the AI checks every draft against",
      ],
    },
  };
}

export const paystackEnabled = () => !!process.env.PAYSTACK_SECRET_KEY;
/** Students can start a payment only with a live Paystack key (sk_live_…), so a test key never sends real students to checkout.
 *  PAYMENTS_OPEN=on in Vercel opens it anyway (for testing). */
export const paystackCheckoutOpen = () =>
  paystackEnabled() && ((process.env.PAYSTACK_SECRET_KEY || "").startsWith("sk_live_") || process.env.PAYMENTS_OPEN === "on");

export async function paystack<T = unknown>(path: string, init?: RequestInit): Promise<{ status: boolean; message: string; data: T }> {
  const res = await fetch(`${process.env.PAYSTACK_BASE_URL || "https://api.paystack.co"}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  return res.json();
}

/** Extends a user's access by `months` from whichever is later: now or their current expiry. Service role only. */
export async function grantSvAccess(admin: SupabaseClient, userId: string, kind: SvPlanKind, months: number, source: string, note?: string) {
  const { data: cur } = await admin.from("sv_access").select("expires_at").eq("user_id", userId).eq("kind", kind).maybeSingle();
  const base = cur?.expires_at && new Date(cur.expires_at).getTime() > Date.now() ? new Date(cur.expires_at) : new Date();
  base.setMonth(base.getMonth() + months);
  const { error } = await admin
    .from("sv_access")
    .upsert({ user_id: userId, kind, expires_at: base.toISOString(), source, note: note || null, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  return base.toISOString();
}

interface PaystackTx {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  metadata?: { user_id?: string; kind?: SvPlanKind } | string | null;
}

/**
 * Verifies a Paystack transaction and credits access once. Used by both the browser callback and the
 * webhook; the sv_payments primary key on the reference makes double-crediting impossible.
 */
export async function creditPaystackReference(admin: SupabaseClient, reference: string, expectUserId?: string) {
  const v = await paystack<PaystackTx>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (!v.status || v.data?.status !== "success") return { ok: false as const, error: "Payment not completed." };
  const meta = typeof v.data.metadata === "string" ? JSON.parse(v.data.metadata || "{}") : v.data.metadata || {};
  const userId = meta.user_id as string | undefined;
  const kind = meta.kind as SvPlanKind | undefined;
  if (!userId || (kind !== "student" && kind !== "supervisor")) return { ok: false as const, error: "Payment is missing its account details." };
  if (expectUserId && expectUserId !== userId) return { ok: false as const, error: "This payment belongs to another account." };
  const plan = svPlans()[kind];
  if (v.data.currency !== "NGN" || v.data.amount < plan.priceNgn * 100) return { ok: false as const, error: "Payment amount doesn't match the plan." };

  const { error: dup } = await admin.from("sv_payments").insert({ reference, user_id: userId, kind, amount_kobo: v.data.amount });
  if (dup) {
    // Already credited (duplicate key) - not an error for the user.
    if (dup.code === "23505") return { ok: true as const, kind, already: true };
    return { ok: false as const, error: dup.message };
  }
  const expires = await grantSvAccess(admin, userId, kind, plan.months, "paystack", reference);
  const { sendReceipt } = await import("@/lib/receipt");
  await sendReceipt(admin, { userId, item: plan.name, amountKobo: v.data.amount, reference, expires, openPath: "/supervisor", whatYouGet: plan.features });
  return { ok: true as const, kind, expires };
}
