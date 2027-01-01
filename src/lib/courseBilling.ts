import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { paystack } from "@/lib/svBilling";
import { COURSES, COURSE_SLUGS } from "@/lib/courses";
import { sendReceipt } from "@/lib/receipt";
import { coursePriceNgn } from "@/lib/courseAccess";

/** Extra-course payments use their own reference prefix, so the one Paystack webhook can tell them apart. */
export const COURSE_REF_PREFIX = "lmcrs_";
export const newCourseReference = () => COURSE_REF_PREFIX + randomBytes(10).toString("hex");
export const isCourseReference = (ref: string) => ref.startsWith(COURSE_REF_PREFIX);

interface PaystackTx {
  status: string;
  amount: number;
  currency: string;
  metadata?: { user_id?: string; course?: string } | string | null;
}

/** Checks an extra-course payment with Paystack and adds the course, once per payment. */
export async function creditCourseReference(admin: SupabaseClient, reference: string, expectUserId?: string) {
  const v = await paystack<PaystackTx>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (!v.status || v.data?.status !== "success") return { ok: false as const, error: "Payment not completed." };
  let meta: { user_id?: string; course?: string } = {};
  try {
    meta = typeof v.data.metadata === "string" ? JSON.parse(v.data.metadata || "{}") : v.data.metadata || {};
  } catch {}
  if (!meta.user_id || !meta.course || !COURSE_SLUGS.has(meta.course)) return { ok: false as const, error: "Payment is missing its course details." };
  if (expectUserId && expectUserId !== meta.user_id) return { ok: false as const, error: "This payment belongs to another account." };
  if (v.data.currency !== "NGN" || v.data.amount < coursePriceNgn() * 100) return { ok: false as const, error: "Payment amount doesn't match the course price." };

  const { error } = await admin
    .from("student_courses")
    .insert({ user_id: meta.user_id, course: meta.course, source: "paid", reference, amount_kobo: v.data.amount });
  if (error && error.code !== "23505") return { ok: false as const, error: error.message };
  if (!error) {
    const name = COURSES.find((c) => c.slug === meta.course)?.name || "Extra course";
    await sendReceipt(admin, {
      userId: meta.user_id, item: `Extra course: ${name}`, amountKobo: v.data.amount, reference, openPath: "/courses",
      whatYouGet: [`${name} added to your courses`, "Its notes, cases and videos in your Notes tab"],
    });
  }
  return { ok: true as const, course: meta.course, already: !!error };
}
