import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { paystack } from "@/lib/svBilling";
import { grantPro, proPlans, type ProPlanId } from "@/lib/pro";
import { sendReceipt } from "@/lib/receipt";

/** Pro payments use their own reference prefix, so the one Paystack webhook can tell them apart. */
export const PRO_REF_PREFIX = "lmpro_";
export const newProReference = () => PRO_REF_PREFIX + randomBytes(10).toString("hex");
export const isProReference = (ref: string) => ref.startsWith(PRO_REF_PREFIX);

interface PaystackTx {
  status: string;
  amount: number;
  currency: string;
  metadata?: { user_id?: string; plan?: ProPlanId } | string | null;
}

/**
 * Checks a Pro payment with Paystack and switches Pro on, once per payment.
 * Used by the webhook and by the page Paystack sends the student back to.
 */
export async function creditProReference(admin: SupabaseClient, reference: string, expectUserId?: string) {
  const v = await paystack<PaystackTx>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (!v.status || v.data?.status !== "success") return { ok: false as const, error: "Payment not completed." };
  let meta: { user_id?: string; plan?: string } = {};
  try {
    meta = typeof v.data.metadata === "string" ? JSON.parse(v.data.metadata || "{}") : v.data.metadata || {};
  } catch {}
  const plan = meta.plan === "monthly" || meta.plan === "yearly" ? proPlans()[meta.plan] : null;
  if (!meta.user_id || !plan) return { ok: false as const, error: "Payment is missing its account details." };
  if (expectUserId && expectUserId !== meta.user_id) return { ok: false as const, error: "This payment belongs to another account." };
  if (v.data.currency !== "NGN" || v.data.amount < plan.priceNgn * 100) return { ok: false as const, error: "Payment amount doesn't match the plan." };

  const { error: dup } = await admin.from("pro_payments").insert({ reference, user_id: meta.user_id, plan: plan.id, amount_kobo: v.data.amount });
  if (dup) {
    if (dup.code === "23505") {
      const { data } = await admin.from("pro_access").select("expires_at").eq("user_id", meta.user_id).maybeSingle();
      return { ok: true as const, already: true, plan: plan.id, expires: data?.expires_at as string | undefined };
    }
    return { ok: false as const, error: dup.message };
  }
  const expires = await grantPro(admin, meta.user_id, plan.months, plan.id, "paystack", reference);
  await sendReceipt(admin, {
    userId: meta.user_id, item: plan.name, amountKobo: v.data.amount, reference, expires, openPath: "/pro",
    whatYouGet: ["Unlimited AI assistant and document help", "Unlimited Moot Court Coach sessions", "Every Pro tool in Legal Mouse, for the whole plan"],
  });
  return { ok: true as const, plan: plan.id, expires };
}
