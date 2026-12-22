"use server";

import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/adminSession";
import { ambassadorAdmin, PASS_HOURS, type PassRow } from "@/lib/ambassador";

async function guard() {
  const ok = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!ok) throw new Error("Not signed in as admin.");
  return ambassadorAdmin();
}

export type AmbassadorRow = {
  id: string; pass_id: string; user_id: string | null; email: string; full_name: string;
  approved_at: string | null; created_at: string;
};
export type PassWithCount = PassRow & { used: number };

const MISSING = "Run the ambassador SQL in Supabase first (file 20261224_ambassador_passes.sql).";
const friendly = (m?: string) => (m && /ambassador/i.test(m) && /does not exist|schema cache|not find/i.test(m) ? MISSING : m || "Something went wrong.");

export async function listAmbassadorsAction(): Promise<{ passes: PassWithCount[]; people: AmbassadorRow[]; error?: string }> {
  try {
    const db = await guard();
    const [p, a] = await Promise.all([
      db.from("ambassador_passes").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("ambassadors").select("*").order("created_at", { ascending: false }).limit(1000),
    ]);
    if (p.error || a.error) return { passes: [], people: [], error: friendly(p.error?.message || a.error?.message) };
    const people = (a.data ?? []) as AmbassadorRow[];
    const passes = ((p.data ?? []) as PassRow[]).map((x) => ({ ...x, used: people.filter((r) => r.pass_id === x.id).length }));
    return { passes, people };
  } catch (e) {
    return { passes: [], people: [], error: friendly((e as Error).message) };
  }
}

export async function createPassAction(label: string, maxUses: number): Promise<{ token?: string; error?: string }> {
  try {
    const db = await guard();
    const name = label.trim().slice(0, 80) || "Ambassadors";
    const uses = Math.max(1, Math.min(500, Math.floor(Number(maxUses) || 1)));
    const token = randomBytes(12).toString("base64url");
    const expires_at = new Date(Date.now() + PASS_HOURS * 3600_000).toISOString();
    const { error } = await db.from("ambassador_passes").insert({ token, label: name, max_uses: uses, expires_at });
    if (error) return { error: friendly(error.message) };
    return { token };
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

/** Ends a pass now: the link stops working and unapproved ambassadors on it are signed out. */
export async function closePassAction(passId: string): Promise<{ error?: string }> {
  try {
    const db = await guard();
    const now = new Date().toISOString();
    const { error } = await db.from("ambassador_passes").update({ closed_at: now }).eq("id", passId).is("closed_at", null);
    if (error) return { error: friendly(error.message) };
    const { data } = await db.from("ambassadors").select("user_id").eq("pass_id", passId).is("approved_at", null).not("user_id", "is", null);
    await Promise.all((data ?? []).map((r) => db.auth.admin.updateUserById(r.user_id as string, { app_metadata: { ambassador_until: now } })));
    return {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

/** Keeps an ambassador as a normal user. */
export async function approveAmbassadorAction(id: string): Promise<{ error?: string }> {
  try {
    const db = await guard();
    const { data: row, error } = await db.from("ambassadors").update({ approved_at: new Date().toISOString() }).eq("id", id).select("user_id").single();
    if (error) return { error: friendly(error.message) };
    if (row?.user_id) await db.auth.admin.updateUserById(row.user_id, { app_metadata: { ambassador_until: null } });
    return {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

/** Deletes an ambassador's account. */
export async function removeAmbassadorAction(id: string): Promise<{ error?: string }> {
  try {
    const db = await guard();
    const { data: row } = await db.from("ambassadors").select("user_id").eq("id", id).maybeSingle();
    if (row?.user_id) {
      const { error } = await db.auth.admin.deleteUser(row.user_id);
      if (error && !/not found/i.test(error.message)) return { error: error.message };
    }
    await db.from("ambassadors").delete().eq("id", id);
    return {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

