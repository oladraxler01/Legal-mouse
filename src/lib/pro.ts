import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminSupabase } from "@/lib/supabaseAdmin";

/* Legal Mouse Pro: plans, free allowances and the server-side limit check. Server only. */

export type ProPlanId = "monthly" | "yearly";
export type ProFeature = "assistant" | "documents" | "coach" | "voice" | "downloads" | "reads";

const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : d;
};

/** Prices are set in Vercel (PRO_MONTHLY_PRICE_NGN, PRO_YEARLY_PRICE_NGN); defaults ₦2,000 and ₦18,000 (25% off 12 months). */
export function proPlans() {
  return {
    monthly: { id: "monthly" as const, name: "Legal Mouse Pro: Monthly", priceNgn: num(process.env.PRO_MONTHLY_PRICE_NGN, 2000), months: 1 },
    yearly: { id: "yearly" as const, name: "Legal Mouse Pro: Yearly", priceNgn: num(process.env.PRO_YEARLY_PRICE_NGN, 18000), months: 12 },
  };
}

/** Free allowances (and Pro allowances where Pro is still capped). Changeable from Vercel. */
export function proLimits() {
  return {
    assistant: { free: num(process.env.FREE_ASSISTANT_PER_DAY, 15), pro: null as number | null, period: "day" as const },
    documents: { free: num(process.env.FREE_DOCUMENTS_PER_DAY, 2), pro: null as number | null, period: "day" as const },
    coach: { free: num(process.env.FREE_COACH_PER_WEEK, 3), pro: null as number | null, period: "week" as const },
    // Seconds of voice calls.
    voice: { free: num(process.env.FREE_VOICE_MINUTES_PER_DAY, 5) * 60, pro: num(process.env.PRO_VOICE_MINUTES_PER_DAY, 30) * 60 as number | null, period: "day" as const },
    // Note and resource downloads: each different file counts once a week.
    downloads: { free: num(process.env.FREE_DOWNLOADS_PER_WEEK, 5), pro: null as number | null, period: "week" as const },
    // Opening files in the app: a fair-use cap so nobody can copy the whole library in a day.
    reads: { free: num(process.env.FREE_READS_PER_DAY, 30), pro: num(process.env.PRO_READS_PER_DAY, 150) as number | null, period: "day" as const },
  } satisfies Record<ProFeature, { free: number; pro: number | null; period: "day" | "week" }>;
}

/** Hidden safety cap on AI Coach turns (each hearing makes many calls). */
const COACH_TURNS_PER_DAY = 150;

export const LIMIT_MESSAGES: Record<ProFeature, (limit: number) => string> = {
  assistant: (n) => `You've used today's ${n} free questions`,
  documents: (n) => `You've used today's ${n} free documents`,
  coach: (n) => `You've used this week's ${n} free Coach sessions`,
  voice: (n) => `You've used today's ${Math.round(n / 60)} minutes of voice calls`,
  downloads: (n) => `You've used this week's ${n} free downloads`,
  reads: (n) => `You've opened ${n} different documents today`,
};

export type QuotaResult = { ok: boolean; pro: boolean; used?: number; limit?: number | null };

/**
 * Uses up an allowance for this user. If the Pro database step hasn't been run yet,
 * nothing is blocked (so the app keeps working).
 */
export async function spendQuota(userId: string, feature: ProFeature | "coach_turns", opts: { amount?: number; key?: string } = {}): Promise<QuotaResult> {
  const l = feature === "coach_turns" ? { free: COACH_TURNS_PER_DAY, pro: null, period: "day" as const } : proLimits()[feature];
  try {
    const { data, error } = await getAdminSupabase().rpc("use_ai_quota", {
      p_user: userId,
      p_feature: feature,
      p_limit: l.free,
      p_period: l.period,
      p_amount: opts.amount ?? 1,
      p_key: opts.key ?? null,
      p_pro_limit: l.pro,
    });
    if (error) {
      console.error("Quota check skipped:", error.message);
      return { ok: true, pro: false };
    }
    return data as QuotaResult;
  } catch (e) {
    console.error("Quota check skipped:", e instanceof Error ? e.message : e);
    return { ok: true, pro: false };
  }
}

/** The JSON reply when a limit is reached. The app shows the "Go Pro" sheet for status 402. */
export function limitResponse(feature: ProFeature, q: QuotaResult) {
  const limit = q.limit ?? 0;
  const resets = proLimits()[feature].period === "week" ? "on Monday" : "at midnight";
  return Response.json(
    {
      error: q.pro ? `${LIMIT_MESSAGES[feature](limit)}. It resets ${resets}.` : `${LIMIT_MESSAGES[feature](limit)}. They come back ${resets}, or go Pro for no limit.`,
      limitReached: true,
      feature,
      pro: q.pro,
      used: q.used ?? limit,
      limit,
    },
    { status: 402 }
  );
}

/** Usage so far this day/week for each feature (for the counter and the Pro page). */
export async function usageFor(db: SupabaseClient, userId: string) {
  const lagos = new Date(Date.now() + 60 * 60 * 1000); // Africa/Lagos is UTC+1 all year
  const day = lagos.toISOString().slice(0, 10);
  const monday = new Date(lagos);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const week = monday.toISOString().slice(0, 10);
  const [{ data: access }, { data: rows }] = await Promise.all([
    db.from("pro_access").select("expires_at, plan, source").eq("user_id", userId).maybeSingle(),
    db.from("ai_usage").select("feature, period, used").eq("user_id", userId).in("period", [`d:${day}`, `w:${week}`]),
  ]);
  const pro = access && new Date(access.expires_at).getTime() > Date.now() ? access : null;
  const limits = proLimits();
  const usage = Object.fromEntries(
    (Object.keys(limits) as ProFeature[]).map((f) => {
      const l = limits[f];
      const period = l.period === "week" ? `w:${week}` : `d:${day}`;
      const used = (rows || []).find((r) => r.feature === f && r.period === period)?.used ?? 0;
      return [f, { used, limit: pro ? l.pro : l.free, period: l.period }];
    })
  ) as Record<ProFeature, { used: number; limit: number | null; period: "day" | "week" }>;
  return { pro, usage };
}

/** Adds Pro time on top of what's left. Service role. */
export async function grantPro(admin: SupabaseClient, userId: string, months: number, plan: ProPlanId | null, source: "paystack" | "admin", note?: string) {
  const { data, error } = await admin.rpc("grant_pro", { p_user: userId, p_months: months, p_plan: plan, p_source: source, p_note: note ?? null });
  if (error) throw new Error(error.message);
  return data as string;
}

/** Gives back a use when the AI failed, so students don't lose questions to our errors. */
export async function refundQuota(userId: string, feature: ProFeature | "coach_turns", amount = 1) {
  const l = feature === "coach_turns" ? { period: "day" as const } : proLimits()[feature];
  try {
    await getAdminSupabase().rpc("use_ai_quota", {
      p_user: userId, p_feature: feature, p_limit: 1_000_000, p_period: l.period, p_amount: -Math.abs(amount), p_key: null, p_pro_limit: 1_000_000,
    });
  } catch {}
}

/**
 * App-wide monthly cap on voice-call minutes, so the Google bill stays within budget.
 * Default 850 minutes (about $20 of Gemini Live). Change with MONTHLY_VOICE_MINUTES in Vercel; 0 turns the cap off.
 */
export const monthlyVoiceMinutes = () => num(process.env.MONTHLY_VOICE_MINUTES, 850);

/** Minutes of voice calls used by everyone this month (Lagos time). */
export async function voiceMinutesThisMonth(): Promise<number | null> {
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit" }).format(new Date()); // 2026-12
  try {
    const { data, error } = await getAdminSupabase().from("ai_usage").select("used").eq("feature", "voice").like("period", `d:${month}-%`).limit(20000);
    if (error) return null;
    return Math.round(((data || []) as { used: number }[]).reduce((s, r) => s + (r.used || 0), 0) / 60);
  } catch {
    return null;
  }
}

/** A reply when this month's voice minutes are used up, or null if calls can go ahead. */
export async function voicePausedResponse() {
  const cap = monthlyVoiceMinutes();
  if (!cap) return null;
  const used = await voiceMinutesThisMonth();
  if (used === null || used < cap) return null; // if the count can't be read, never block
  return Response.json(
    { error: "Voice calls are paused until the 1st of next month. You can still type, or tap the mic to talk.", voicePaused: true },
    { status: 503 }
  );
}
