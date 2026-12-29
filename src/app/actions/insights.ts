"use server";

import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/adminSession";
import { getAdminSupabase } from "@/lib/supabaseAdmin";

async function guard() {
  const ok = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!ok) throw new Error("Not signed in as admin.");
  return getAdminSupabase();
}

export type Insight = { id: string; latin_term: string; meaning: string; principle: string; created_at: string };
export type InsightInput = { latin_term: string; meaning: string; principle: string };

const clean = (i: InsightInput) => ({
  latin_term: i.latin_term.trim().replace(/\s+/g, " ").slice(0, 200),
  meaning: i.meaning.trim().slice(0, 600),
  principle: i.principle.trim().slice(0, 2000),
});
const invalid = (i: InsightInput) =>
  i.latin_term.length < 2 ? "Enter the Latin term or maxim." : i.meaning.length < 2 ? `Add the meaning for "${i.latin_term}".` : i.principle.length < 2 ? `Add the principle for "${i.latin_term}".` : null;

export async function listInsightsAction(): Promise<{ rows: Insight[]; error?: string }> {
  try {
    const { data, error } = await (await guard()).from("legal_insights").select("id, latin_term, meaning, principle, created_at").order("created_at", { ascending: false }).limit(5000);
    return error ? { rows: [], error: error.message } : { rows: (data || []) as Insight[] };
  } catch (e) {
    return { rows: [], error: (e as Error).message };
  }
}

/** Adds one or many. Terms already in the list are skipped, not doubled. */
export async function addInsightsAction(items: InsightInput[]): Promise<{ added: number; skipped: string[]; error?: string }> {
  try {
    const db = await guard();
    const list = items.slice(0, 500).map(clean);
    for (const i of list) {
      const bad = invalid(i);
      if (bad) return { added: 0, skipped: [], error: bad };
    }
    const { data: have } = await db.from("legal_insights").select("latin_term").limit(5000);
    const seen = new Set(((have || []) as { latin_term: string }[]).map((r) => r.latin_term.trim().toLowerCase()));
    const fresh: typeof list = [];
    const skipped: string[] = [];
    for (const i of list) {
      const k = i.latin_term.toLowerCase();
      if (seen.has(k)) skipped.push(i.latin_term);
      else {
        seen.add(k);
        fresh.push(i);
      }
    }
    if (fresh.length) {
      const { error } = await db.from("legal_insights").insert(fresh);
      if (error) return { added: 0, skipped, error: error.message };
    }
    return { added: fresh.length, skipped };
  } catch (e) {
    return { added: 0, skipped: [], error: (e as Error).message };
  }
}

export async function updateInsightAction(id: string, input: InsightInput): Promise<{ error?: string }> {
  try {
    const i = clean(input);
    const bad = invalid(i);
    if (bad) return { error: bad };
    const { error } = await (await guard()).from("legal_insights").update(i).eq("id", id);
    return error ? { error: error.message } : {};
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function deleteInsightAction(id: string): Promise<{ error?: string }> {
  try {
    const { error } = await (await guard()).from("legal_insights").delete().eq("id", id);
    return error ? { error: error.message } : {};
  } catch (e) {
    return { error: (e as Error).message };
  }
}
