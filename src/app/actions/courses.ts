"use server";

import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/adminSession";
import { getAdminSupabase } from "@/lib/supabaseAdmin";

async function guard() {
  const ok = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!ok) throw new Error("Not signed in as admin.");
  return getAdminSupabase();
}

const MISSING = "Run the course selection SQL in Supabase first (file 20261229_course_selection.sql).";
const friendly = (m?: string) => (m && /lm_school_list|school_sessions|student_courses/i.test(m) ? MISSING : m || "Something went wrong.");

export type SchoolRow = { school_key: string; school: string; students: number | null; started_at: string | null };

/** Schools (from the waitlist), how many signed up, and when their current session started. */
export async function listSchoolsAction(): Promise<{ rows: SchoolRow[]; error?: string }> {
  try {
    const db = await guard();
    const { data, error } = await db.rpc("lm_school_list");
    if (error) return { rows: [], error: friendly(error.message) };
    return { rows: (data || []) as SchoolRow[] };
  } catch (e) {
    return { rows: [], error: e instanceof Error ? e.message : "Something went wrong." };
  }
}

/** Starts a new session for one school: its students pick 5 courses again, and paid extras end. */
export async function startNewSessionAction(schoolKey: string, school: string): Promise<{ success: boolean; started_at?: string; error?: string }> {
  try {
    const db = await guard();
    const started_at = new Date().toISOString();
    const { error } = await db.from("school_sessions").upsert({ school_key: schoolKey, school, started_at }, { onConflict: "school_key" });
    if (error) return { success: false, error: friendly(error.message) };
    return { success: true, started_at };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Something went wrong." };
  }
}
