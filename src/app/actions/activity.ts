"use server";

import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/adminSession";
import { getAdminSupabase } from "@/lib/supabaseAdmin";

export interface ActivityRow {
  id: string;
  name: string;
  email: string;
  student_id: string | null;
  signed_up: string;
  last_open: string | null;
  days_active_30: number;
  opens_30: number;
  opens_today: number;
  streak: number;
}
export interface ActivityReport {
  rows: ActivityRow[];
  accounts: number;
  joined_today: number;
  active_today: number;
  active_7: number;
  daily: { day: string; people: number }[];
  error?: string;
}

const lagosDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });

/** Everyone with an account: when they joined, and how often they open the app. */
export async function activityReportAction(): Promise<ActivityReport> {
  const empty: ActivityReport = { rows: [], accounts: 0, joined_today: 0, active_today: 0, active_7: 0, daily: [] };
  try {
    if (!verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value)) return { ...empty, error: "Not authorised." };
    const db = getAdminSupabase();

    const users: { id: string; email?: string; created_at: string; last_sign_in_at?: string | null; user_metadata?: Record<string, unknown> }[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return { ...empty, error: error.message };
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }

    const today = lagosDay(new Date());
    const since = lagosDay(new Date(Date.now() - 29 * 864e5));
    const week = lagosDay(new Date(Date.now() - 6 * 864e5));
    const opens = await db.from("app_opens").select("user_id, day, opens, last_at").gte("day", since).limit(100000);
    const missing = opens.error && /app_opens/.test(opens.error.message);
    const { data: profs } = await db.from("profiles").select("id, full_name, student_id, current_streak").limit(100000);
    const prof = new Map(((profs || []) as { id: string; full_name: string | null; student_id: string | null; current_streak: number | null }[]).map((p) => [p.id, p]));

    type O = { user_id: string; day: string; opens: number; last_at: string };
    const byUser = new Map<string, O[]>();
    const perDay = new Map<string, number>();
    ((opens.data || []) as O[]).forEach((o) => {
      byUser.set(o.user_id, [...(byUser.get(o.user_id) || []), o]);
      perDay.set(o.day, (perDay.get(o.day) || 0) + 1);
    });

    const rows: ActivityRow[] = users.map((u) => {
      const p = prof.get(u.id);
      const os = byUser.get(u.id) || [];
      const last = os.reduce<string | null>((m, o) => (!m || o.last_at > m ? o.last_at : m), null);
      return {
        id: u.id,
        name: p?.full_name || String(u.user_metadata?.full_name || "") || "",
        email: u.email || "",
        student_id: p?.student_id || null,
        signed_up: u.created_at,
        last_open: last || u.last_sign_in_at || null,
        days_active_30: os.length,
        opens_30: os.reduce((n, o) => n + o.opens, 0),
        opens_today: os.find((o) => o.day === today)?.opens || 0,
        streak: p?.current_streak || 0,
      };
    });
    rows.sort((a, b) => b.days_active_30 - a.days_active_30 || b.opens_30 - a.opens_30 || (b.last_open || "").localeCompare(a.last_open || ""));

    const daily: { day: string; people: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = lagosDay(new Date(Date.now() - i * 864e5));
      daily.push({ day: d, people: perDay.get(d) || 0 });
    }
    return {
      rows,
      accounts: users.length,
      joined_today: users.filter((u) => lagosDay(new Date(u.created_at)) === today).length,
      active_today: rows.filter((r) => r.opens_today > 0).length,
      active_7: [...byUser.values()].filter((os) => os.some((o) => o.day >= week)).length,
      daily,
      error: missing ? "Run supabase/migrations/20270108_announcements_activity.sql in Supabase to start counting app opens." : undefined,
    };
  } catch (err) {
    return { ...empty, error: (err as Error).message };
  }
}
