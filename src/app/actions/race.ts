"use server";

import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/adminSession";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { RACE_ENDS_LABEL, RACE_PRIZES, SITE_URL, baseCode, naira, refLink, matchSchool } from "@/lib/race";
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
  applied_at: string; approved_at: string | null; joined: number; waiting: number; today: number; top_device_count: number; pre_race: number;
};
export type SchoolSignups = { school: string; signups: number; given_to: string | null; given_at: string | null; waiting: number; joined: number };
export type FormApplication = { id: string; full_name: string; email: string; school: string; level: string | null; whatsapp: string; created_at: string; has_account: boolean };
export type PassPerson = { user_id: string; full_name: string; email: string; school: string; pass: "Approved" | "Pass ended" | "On pass" };
export type RaceReferral = {
  user_id: string; full_name: string; email: string; created_at: string; activated_at: string | null;
  device_id: string | null; device_count: number; removed_at: string | null;
  /** On the waitlist with this code but no account yet. */
  on_waitlist?: boolean;
};

/** Everyone in the race, plus pass ambassadors who aren't in it yet (with their school from the waitlist). */
async function findUserByEmail(db: DB, email: string) {
  const t = email.trim().toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    const u = data.users.find((x) => (x.email || "").toLowerCase() === t);
    if (u) return u;
    if (data.users.length < 1000) break;
  }
  return null;
}

/** Applications sent from the public form (people may not have an account yet). */
export async function listFormApplicationsAction(): Promise<{ rows: FormApplication[]; missingSql?: boolean }> {
  try {
    const db = await guard();
    const { data, error } = await db.from("race_applications").select("id, full_name, email, school, level, whatsapp, created_at").eq("status", "pending").order("created_at").limit(500);
    if (error) return { rows: [], missingSql: /race_applications/.test(error.message) };
    const rows = (data || []) as Omit<FormApplication, "has_account">[];
    const emails = new Set<string>();
    if (rows.length) {
      for (let page = 1; page <= 20; page++) {
        const { data: u, error: e } = await db.auth.admin.listUsers({ page, perPage: 1000 });
        if (e) break;
        u.users.forEach((x) => x.email && emails.add(x.email.toLowerCase()));
        if (u.users.length < 1000) break;
      }
    }
    return { rows: rows.map((r) => ({ ...r, has_account: emails.has(r.email.toLowerCase()) })) };
  } catch {
    return { rows: [] };
  }
}

/**
 * Approves a form application. If they don't have an account yet, one is made for them
 * (their email is let through the invite-only check first), and the welcome email has a
 * button to set their password.
 */
export async function approveFormApplicationAction(id: string): Promise<{ error?: string; code?: string }> {
  try {
    const db = await guard();
    const { data: app, error } = await db.from("race_applications").select("*").eq("id", id).maybeSingle();
    if (error || !app) return { error: friendly(error?.message) || "Application not found." };
    const email = (app.email as string).toLowerCase();

    let user = await findUserByEmail(db, email);
    let setupLink: string | undefined;
    if (!user) {
      // Let this email past the invite-only sign-up check.
      const { data: wl } = await db.from("waitlist").select("id, invited_at").eq("email", email).maybeSingle();
      const now = new Date().toISOString();
      const w = wl
        ? await db.from("waitlist").update({ invited_at: wl.invited_at || now }).eq("id", wl.id)
        : await db.from("waitlist").insert({ full_name: app.full_name, email, phone: app.whatsapp, role: "student", institution: app.school, level: app.level, source: "ambassador form", invited_at: now });
      if (w.error) return { error: w.error.message };
      const made = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: app.full_name } });
      if (made.error || !made.data.user) return { error: `Couldn't create their account: ${made.error?.message || "unknown error"}` };
      user = made.data.user;
      const { randomBytes } = await import("crypto");
      const token = randomBytes(24).toString("hex");
      await db.from("race_applications").update({ welcome_token: token }).eq("id", id);
      setupLink = `${SITE_URL}/ambassadors/welcome?t=${token}`;
    }

    const code = await approve(db, user.id, app.school as string, "applied", { level: app.level, whatsapp: app.whatsapp, setupLink });
    await db.from("race_applications").update({ status: "approved", user_id: user.id, decided_at: new Date().toISOString() }).eq("id", id);
    return { code };
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

export async function declineFormApplicationAction(id: string): Promise<{ error?: string }> {
  try {
    const { error } = await (await guard()).from("race_applications").update({ status: "declined", decided_at: new Date().toISOString() }).eq("id", id);
    return error ? { error: friendly(error.message) } : {};
  } catch (e) {
    return { error: friendly((e as Error).message) };
  }
}

export async function listRaceAction(): Promise<{ race: RaceAmbassador[]; passPeople: PassPerson[]; error?: string }> {
  try {
    const db = await guard();
    const { data, error } = await db.rpc("race_admin_list");
    if (error) return { race: [], passPeople: [], error: friendly(error.message) };
    const race = ((data || []) as RaceAmbassador[]).map((r) => ({ ...r, joined: Number(r.joined), waiting: Number(r.waiting), today: Number(r.today), top_device_count: Number(r.top_device_count), pre_race: Number(r.pre_race || 0) }));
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

type Extra = { level?: string | null; whatsapp?: string | null; setupLink?: string };

async function approve(db: DB, userId: string, school: string | null, source: "applied" | "admin", extra: Extra = {}) {
  const { data: cur } = await db.from("race_ambassadors").select("code, school, status").eq("user_id", userId).maybeSingle();
  const sch = (school ?? (cur?.school as string) ?? "").trim();
  if (!sch) throw new Error("Pick a school first.");
  const code = (cur?.code as string) || (await freeCode(db, await nameOf(db, userId), sch));
  const { error } = await db.from("race_ambassadors").upsert(
    {
      user_id: userId, school: sch, code, status: "approved", approved_at: new Date().toISOString(),
      ...(cur ? {} : { source }),
      ...(extra.level ? { level: extra.level } : {}),
      ...(extra.whatsapp ? { whatsapp: extra.whatsapp } : {}),
    },
    { onConflict: "user_id" }
  );
  if (error) throw new Error(error.message);
  try {
    await restoreAccess(db, userId);
  } catch (e) {
    console.error("Campus Race: couldn't restore app access for", userId, (e as Error).message);
  }
  // Students from their school who joined while it had no ambassador now count for them.
  await moveSchoolJoins(db, sch, userId, code);
  // Welcome email, only the first time they become an ambassador (not when a paused code is resumed).
  if (cur?.status !== "approved" && cur?.status !== "paused") await sendWelcome(db, userId, sch, code, extra.setupLink);
  return code;
}

async function sendWelcome(db: DB, userId: string, school: string, code: string, setupLink?: string) {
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
      setupLink,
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
      userId = (await findUserByEmail(db, t))?.id;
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
    const db = await guard();
    const { data, error } = await db.rpc("race_admin_referrals", { p_ambassador: ambassadorId });
    if (error) return { rows: [], error: friendly(error.message) };
    const rows = ((data || []) as RaceReferral[]).map((r) => ({ ...r, device_count: Number(r.device_count) }));
    // People who joined the waitlist with this code but haven't made an account yet.
    const { data: amb } = await db.from("race_ambassadors").select("code").eq("user_id", ambassadorId).maybeSingle();
    if (amb?.code) {
      const { data: wl } = await db.from("waitlist").select("id, full_name, email, created_at").eq("ref_code", amb.code).order("created_at", { ascending: false }).limit(2000);
      const have = new Set(rows.map((r) => (r.email || "").toLowerCase()));
      for (const w of (wl || []) as { id: string; full_name: string; email: string; created_at: string }[]) {
        if (have.has(w.email.toLowerCase())) continue;
        rows.push({ user_id: `wl-${w.id}`, full_name: w.full_name, email: w.email, created_at: w.created_at, activated_at: null, device_id: null, device_count: 0, removed_at: null, on_waitlist: true });
      }
    }
    return { rows };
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

/** Schools whose ambassador isn't on the race yet, with their pre-race sign-ups. */
export async function listSchoolSignupsAction(): Promise<{ rows: SchoolSignups[]; missingSql?: boolean }> {
  try {
    const db = await guard();
    const { data, error } = await db.from("race_school_signups").select("school, signups, given_to, given_at").order("signups", { ascending: false }).order("school");
    if (error) return { rows: [], missingSql: /does not exist|schema cache|not find/i.test(error.message) };
    const rows = ((data || []) as Omit<SchoolSignups, "waiting" | "joined">[]).map((r) => ({ ...r, waiting: 0, joined: 0 }));
    if (!rows.length) return { rows };
    const key = new Map(rows.map((r) => [r.school, matchSchool(r.school) || r.school]));

    // Joined: opened the installed app, held under the school (needs 20270109_race_school_joins.sql).
    const { data: joins, error: jErr } = await db.from("race_school_joins").select("school").limit(100000);
    const joinCount = new Map<string, number>();
    ((joins || []) as { school: string }[]).forEach((j) => joinCount.set(j.school, (joinCount.get(j.school) || 0) + 1));

    // Waiting: on the waitlist for that school, no account yet.
    const emails = new Set<string>();
    for (let page = 1; page <= 20; page++) {
      const { data: u, error: uErr } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (uErr) break;
      u.users.forEach((x) => x.email && emails.add(x.email.toLowerCase()));
      if (u.users.length < 1000) break;
    }
    const { data: wl } = await db.from("waitlist").select("email, institution").limit(10000);
    const waitCount = new Map<string, number>();
    ((wl || []) as { email: string; institution: string | null }[]).forEach((w) => {
      if (emails.has((w.email || "").toLowerCase())) return;
      const k = matchSchool(w.institution);
      if (k) waitCount.set(k, (waitCount.get(k) || 0) + 1);
    });

    rows.forEach((r) => {
      const k = key.get(r.school) || r.school;
      r.joined = r.given_to ? 0 : joinCount.get(k) || 0;
      r.waiting = r.given_to ? 0 : waitCount.get(k) || 0;
    });
    return { rows, missingSql: !!jErr && /race_school_joins/.test(jErr.message) };
  } catch {
    return { rows: [] };
  }
}

/** Moves students held under a school (joined while it had no ambassador) to that school's ambassador. */
async function moveSchoolJoins(db: DB, school: string, ambassadorId: string, code: string) {
  const k = matchSchool(school) || school;
  const { data: joins } = await db.from("race_school_joins").select("user_id, joined_at, device_id, ip").eq("school", k);
  let moved = 0;
  for (const j of (joins || []) as { user_id: string; joined_at: string; device_id: string | null; ip: string | null }[]) {
    if (j.user_id === ambassadorId) continue;
    const ins = await db.from("race_referrals").insert({ user_id: j.user_id, ambassador_id: ambassadorId, code, created_at: j.joined_at, activated_at: j.joined_at, device_id: j.device_id, ip: j.ip });
    if (!ins.error) moved++;
    await db.from("race_school_joins").delete().eq("user_id", j.user_id);
  }
  return moved;
}

/** Gives a school's pre-race sign-ups to an ambassador (they go into Waiting). */
export async function giveSchoolSignupsAction(school: string, ambassadorId: string): Promise<{ error?: string; added?: number; joined?: number }> {
  try {
    const db = await guard();
    const { data, error } = await db.rpc("race_give_school", { p_school: school, p_ambassador: ambassadorId });
    if (error) return { error: friendly(error.message) };
    // Students from that school who already joined now count as Joined for the ambassador.
    let moved = 0;
    const k = matchSchool(school) || school;
    const { data: joins } = await db.from("race_school_joins").select("user_id, joined_at, device_id, ip").eq("school", k);
    const { data: amb } = await db.from("race_ambassadors").select("code, pre_race_waiting").eq("user_id", ambassadorId).maybeSingle();
    const a = amb as { code: string; pre_race_waiting: number | null } | null;
    for (const j of (joins || []) as { user_id: string; joined_at: string; device_id: string | null; ip: string | null }[]) {
      if (!a || j.user_id === ambassadorId) continue;
      const ins = await db.from("race_referrals").insert({ user_id: j.user_id, ambassador_id: ambassadorId, code: a.code, created_at: j.joined_at, activated_at: j.joined_at, device_id: j.device_id, ip: j.ip });
      if (!ins.error) moved++;
      await db.from("race_school_joins").delete().eq("user_id", j.user_id);
    }
    // Those joiners were part of the school's pre-race sign-ups, so they leave Waiting.
    if (a && moved) {
      const { data: now } = await db.from("race_ambassadors").select("pre_race_waiting").eq("user_id", ambassadorId).maybeSingle();
      const w = (now as { pre_race_waiting: number | null } | null)?.pre_race_waiting || 0;
      await db.from("race_ambassadors").update({ pre_race_waiting: Math.max(0, w - moved) }).eq("user_id", ambassadorId);
    }
    return { added: Number(data), joined: moved };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong." };
  }
}
