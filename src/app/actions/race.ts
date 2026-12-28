"use server";

import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/adminSession";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { RACE_ENDS_LABEL, RACE_PRIZES, SITE_URL, baseCode, naira, refLink } from "@/lib/race";
import { emailConfigured, sendEmail } from "@/lib/email";
import { raceAmbassadorEmail } from "@/lib/emailTemplates";

type DB = ReturnType<typeof getAdminSupabase>;

async function guard() {
  const ok = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!ok) throw new Error("Not signed in as admin.");
  return getAdminSupabase();
}

const MISSING = "Run the Campus Race SQL in Supabase first (file 20261231_campus_race.sql).";
const friendly = (m?: string) => (m && /race_/i.test(m) && /does not exist|schema cache|not find/i.test(m) ? MISSING : m || "Something went wrong.");

export type RaceAmbassador = {
  user_id: string; full_name: string; email: string; student_id: string | null; code: string | null; school: string;
  level: string | null; whatsapp: string | null; status: "pending" | "approved" | "declined" | "paused"; source: string;
  applied_at: string; approved_at: string | null; joined: number; waiting: number; today: number; top_device_count: number;
};
export type PassPerson = { user_id: string; full_name: string; email: string; school: string; pass: "Approved" | "Pass ended" | "On pass" };
export type RaceReferral = {
  user_id: string; full_name: string; email: string; created_at: string; activated_at: string | null;
  device_id: string | null; device_count: number; removed_at: string | null;
};

/** Everyone in the race, plus pass ambassadors who aren't in it yet (with their school from the waitlist). */
export async function listRaceAction(): Promise<{ race: RaceAmbassador[]; passPeople: PassPerson[]; error?: string }> {
  try {
    const db = await guard();
    const { data, error } = await db.rpc("race_admin_list");
    if (error) return { race: [], passPeople: [], error: friendly(error.message) };
    const race = ((data || []) as RaceAmbassador[]).map((r) => ({ ...r, joined: Number(r.joined), waiting: Number(r.waiting), today: Number(r.today), top_device_count: Number(r.top_device_count) }));
    const inRace = new Set(race.map((r) => r.user_id));

    const { data: amb } = await db.from("ambassadors").select("user_id, email, full_name, approved_at, pass_id").not("user_id", "is", null);
    const rows = ((amb || []) as { user_id: string; email: string; full_name: string; approved_at: string | null; pass_id: string }[]).filter((a) => !inRace.has(a.user_id));
    const { data: passes } = await db.from("ambassador_passes").select("id, expires_at, closed_at");
    const ends = new Map(((passes || []) as { id: string; expires_at: string; closed_at: string | null }[]).map((p) => [p.id, Math.min(Date.parse(p.expires_at), p.closed_at ? Date.parse(p.closed_at) : Infinity)]));
    const emails = rows.map((r) => r.email.toLowerCase());
    const { data: wl } = emails.length ? await db.from("waitlist").select("email, institution").in("email", emails) : { data: [] };
    const school = new Map(((wl || []) as { email: string; institution: string | null }[]).map((w) => [w.email.toLowerCase(), w.institution || ""]));
    const passPeople: PassPerson[] = rows.map((r) => ({
      user_id: r.user_id,
      full_name: r.full_name,
      email: r.email,
      school: school.get(r.email.toLowerCase()) || "",
      pass: r.approved_at ? "Approved" : (ends.get(r.pass_id) ?? 0) <= Date.now() ? "Pass ended" : "On pass",
    }));
    return { race, passPeople };
  } catch (e) {
    return { race: [], passPeople: [], error: friendly((e as Error).message) };
  }
}

/** A free code like CHIDI-LAG, or CHIDI-LAG2, CHIDI-LAG3... if taken. */
async function freeCode(db: DB, name: string, school: string) {
  const base = baseCode(name, school);
  const { data } = await db.from("race_ambassadors").select("code").like("code", `${base}%`);
  const taken = new Set(((data || []) as { code: string | null }[]).map((r) => r.code));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) if (!taken.has(`${base}${i}`)) return `${base}${i}`;
  return `${base}${Date.now() % 100000}`;
}

async function nameOf(db: DB, userId: string) {
  const { data: p } = await db.from("profiles").select("full_name").eq("id", userId).maybeSingle();
  if (p?.full_name) return p.full_name as string;
  const { data } = await db.auth.admin.getUserById(userId);
  return (data.user?.user_metadata?.full_name as string) || data.user?.email?.split("@")[0] || "LM";
}

/** Ends any 24-hour test pass, so the ambassador keeps normal access to the app. */
async function restoreAccess(db: DB, userId: string) {
  const { data } = await db.auth.admin.getUserById(userId);
  if (data.user?.app_metadata && "ambassador_until" in data.user.app_metadata && data.user.app_metadata.ambassador_until) {
    await db.auth.admin.updateUserById(userId, { app_metadata: { ambassador_until: null } });
  }
  await db.from("ambassadors").update({ approved_at: new Date().toISOString() }).eq("user_id", userId).is("approved_at", null);
}

async function approve(db: DB, userId: string, school: string | null, source: "applied" | "admin") {
  const { data: cur } = await db.from("race_ambassadors").select("code, school, status").eq("user_id", userId).maybeSingle();
  const sch = (school ?? (cur?.school as string) ?? "").trim();
  if (!sch) throw new Error("Pick a school first.");
  const code = (cur?.code as string) || (await freeCode(db, await nameOf(db, userId), sch));
  const { error } = await db.from("race_ambassadors").upsert(
    { user_id: userId, school: sch, code, status: "approved", approved_at: new Date().toISOString(), ...(cur ? {} : { source }) },
    { onConflict: "user_id" }
  );
  if (error) throw new Error(error.message);
  try {
    await restoreAccess(db, userId);
  } catch (e) {
    console.error("Campus Race: couldn't restore app access for", userId, (e as Error).message);
  }
  // Welcome email, only the first time they become an ambassador (not when a paused code is resumed).
  if (cur?.status !== "approved" && cur?.status !== "paused") await sendWelcome(db, userId, sch, code);
  return code;
}

async function sendWelcome(db: DB, userId: string, school: string, code: string) {
  if (!emailConfigured()) return;
  try {
    const { data } = await db.auth.admin.getUserById(userId);
    const to = data.user?.email;
    if (!to) return;
    const mail = raceAmbassadorEmail({
      name: await nameOf(db, userId),
      school,
      code,
      link: refLink(code),
      racePage: `${SITE_URL}/race`,
      installPage: `${SITE_URL}/install`,
      endsLabel: RACE_ENDS_LABEL,
      prizes: RACE_PRIZES.map(naira),
    });
    const r = await sendEmail({ to, ...mail });
    if (!r.ok) console.error("Campus Race: welcome email failed", r.error);
  } catch (e) {
    console.error("Campus Race: welcome email failed", (e as Error).message);
  }
}

export async function approveApplicationAction(userId: string): Promise<{ error?: string; code?: string }> {
  try {
    return { code: await approve(await guard(), userId, null, "applied") };
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

export async function declineApplicationAction(userId: string): Promise<{ error?: string }> {
  try {
    const { error } = await (await guard()).from("race_ambassadors").update({ status: "declined" }).eq("user_id", userId).eq("status", "pending");
    return error ? { error: friendly(error.message) } : {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

/** Adds people (e.g. pass ambassadors) straight into the race. */
export async function addToRaceAction(people: { userId: string; school: string }[]): Promise<{ error?: string; added: number }> {
  let added = 0;
  try {
    const db = await guard();
    for (const p of people.slice(0, 200)) {
      if (!p.school.trim()) return { error: "Pick a school for everyone you ticked.", added };
      await approve(db, p.userId, p.school, "admin");
      added++;
    }
    return { added };
  } catch (e) {
    return { error: friendly((e as Error).message), added };
  }
}

/** Adds any student by email or LM ID. */
export async function addByEmailAction(target: string, school: string): Promise<{ error?: string; code?: string }> {
  try {
    const db = await guard();
    const t = target.trim().toLowerCase();
    let userId: string | undefined;
    if (/^lm\d+$/.test(t)) {
      const { data } = await db.from("profiles").select("id").ilike("student_id", t).maybeSingle();
      userId = data?.id as string | undefined;
    } else if (t.includes("@")) {
      for (let page = 1; page <= 20 && !userId; page++) {
        const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) break;
        userId = data.users.find((u) => (u.email || "").toLowerCase() === t)?.id;
        if (data.users.length < 1000) break;
      }
    } else {
      return { error: "Enter the person's email or student ID (LM00001)." };
    }
    if (!userId) return { error: "No Legal Mouse account matches that." };
    return { code: await approve(db, userId, school, "admin") };
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

export async function setPausedAction(userId: string, paused: boolean): Promise<{ error?: string }> {
  try {
    const { error } = await (await guard())
      .from("race_ambassadors")
      .update({ status: paused ? "paused" : "approved" })
      .eq("user_id", userId)
      .in("status", ["approved", "paused"]);
    return error ? { error: friendly(error.message) } : {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

/** Takes someone out of the race (their referrals go too). */
export async function removeFromRaceAction(userId: string): Promise<{ error?: string }> {
  try {
    const { error } = await (await guard()).from("race_ambassadors").delete().eq("user_id", userId);
    return error ? { error: friendly(error.message) } : {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

export async function listReferralsAction(ambassadorId: string): Promise<{ rows: RaceReferral[]; error?: string }> {
  try {
    const { data, error } = await (await guard()).rpc("race_admin_referrals", { p_ambassador: ambassadorId });
    if (error) return { rows: [], error: friendly(error.message) };
    return { rows: ((data || []) as RaceReferral[]).map((r) => ({ ...r, device_count: Number(r.device_count) })) };
  } catch (e) {
    return { rows: [], error: friendly((e as Error).message) };
  }
}

/** Removes (or puts back) one sign-up that looks fake. */
export async function setReferralRemovedAction(studentId: string, removed: boolean): Promise<{ error?: string }> {
  try {
    const { error } = await (await guard())
      .from("race_referrals")
      .update({ removed_at: removed ? new Date().toISOString() : null })
      .eq("user_id", studentId);
    return error ? { error: friendly(error.message) } : {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}
