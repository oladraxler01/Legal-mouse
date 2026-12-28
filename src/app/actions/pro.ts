"use server";

import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/adminSession";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { grantPro } from "@/lib/pro";

async function guard() {
  const ok = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!ok) throw new Error("Not signed in as admin.");
  return getAdminSupabase();
}

const MISSING = "Run the Pro SQL in Supabase first (file 20261226_pro.sql).";
const friendly = (m?: string) => (m && /pro_access|pro_payments|grant_pro/i.test(m) && /does not exist|schema cache|not find/i.test(m) ? MISSING : m || "Something went wrong.");

export type ProMember = { user_id: string; email: string; name: string; student_id: string; expires_at: string; plan: string | null; source: string; note: string | null };
export type ProPayment = { reference: string; email: string; student_id: string; plan: string; amount_kobo: number; created_at: string };

async function people(db: ReturnType<typeof getAdminSupabase>) {
  const map = new Map<string, { email: string; name: string; student_id: string }>();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    for (const u of data.users) map.set(u.id, { email: u.email || "", name: (u.user_metadata?.full_name as string) || "", student_id: "" });
    if (data.users.length < 1000) break;
  }
  // Student IDs (LM00001); missing until the student ID SQL has been run.
  const { data: ids } = await db.from("profiles").select("id, student_id").not("student_id", "is", null).limit(100000);
  for (const r of (ids ?? []) as { id: string; student_id: string }[]) {
    const p = map.get(r.id);
    if (p) p.student_id = r.student_id;
  }
  return map;
}

export async function listProAction(): Promise<{ members: ProMember[]; payments: ProPayment[]; error?: string }> {
  try {
    const db = await guard();
    const [a, p] = await Promise.all([
      db.from("pro_access").select("*").order("expires_at", { ascending: true }).limit(2000),
      db.from("pro_payments").select("*").order("created_at", { ascending: false }).limit(300),
    ]);
    if (a.error || p.error) return { members: [], payments: [], error: friendly(a.error?.message || p.error?.message) };
    const who = await people(db);
    const members = (a.data ?? []).map((r) => ({ ...r, email: who.get(r.user_id)?.email || "(deleted account)", name: who.get(r.user_id)?.name || "", student_id: who.get(r.user_id)?.student_id || "" })) as ProMember[];
    const payments = (p.data ?? []).map((r) => ({ ...r, email: who.get(r.user_id)?.email || "(deleted account)", student_id: who.get(r.user_id)?.student_id || "" })) as ProPayment[];
    return { members, payments };
  } catch (e) {
    return { members: [], payments: [], error: friendly((e as Error).message) };
  }
}

/** Gives (or adds) months of Pro to the account with this email. */
export async function giveProAction(email: string, months: number, note: string): Promise<{ error?: string; until?: string }> {
  try {
    const db = await guard();
    const target = email.trim().toLowerCase();
    const byId = /^lm\d+$/.test(target);
    if (!byId && !target.includes("@")) return { error: "Enter the person's email or student ID (LM00001)." };
    const who = await people(db);
    const id = [...who.entries()].find(([, v]) => (byId ? v.student_id.toLowerCase() === target : v.email.toLowerCase() === target))?.[0];
    if (!id) return { error: byId ? "No student has that ID." : "No Legal Mouse account uses that email." };
    const m = Math.max(1, Math.min(36, Math.floor(Number(months) || 1)));
    return { until: await grantPro(db, id, m, null, "admin", note.trim().slice(0, 120) || "Given by admin") };
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

export async function extendProAction(userId: string, months: number): Promise<{ error?: string }> {
  try {
    const db = await guard();
    await grantPro(db, userId, Math.max(1, Math.min(36, Math.floor(months))), null, "admin");
    return {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

/** Ends Pro now. Payments stay on record. */
export async function removeProAction(userId: string): Promise<{ error?: string }> {
  try {
    const db = await guard();
    const { error } = await db.from("pro_access").delete().eq("user_id", userId);
    return error ? { error: friendly(error.message) } : {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}
