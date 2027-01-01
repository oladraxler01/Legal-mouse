import type { SupabaseClient } from "@supabase/supabase-js";
import { emailConfigured, sendEmail } from "@/lib/email";
import { paymentReceiptEmail } from "@/lib/emailTemplates";

/** Emails the student their receipt. Called once, right after a payment is first credited. Never throws. */
export async function sendReceipt(
  admin: SupabaseClient,
  p: { userId: string; item: string; amountKobo: number; reference: string; expires?: string | null; whatYouGet: string[]; openPath: string },
) {
  try {
    if (!emailConfigured()) return;
    const { data } = await admin.auth.admin.getUserById(p.userId);
    const to = data.user?.email;
    if (!to) return;
    const name = String(data.user?.user_metadata?.full_name || "");
    await sendEmail({
      to,
      ...paymentReceiptEmail({ name, item: p.item, amountNgn: Math.round(p.amountKobo / 100), reference: p.reference, paidAt: new Date().toISOString(), expires: p.expires, whatYouGet: p.whatYouGet, openPath: p.openPath }),
    });
  } catch (e) {
    console.error("receipt email failed", e);
  }
}
