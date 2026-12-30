/* Server side of course selection. Server only (uses the service role). */
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { allNoteTags, folderForTag, folderTag } from "@/lib/noteFolders";
import { COURSE_SLUGS, EMPLOYMENT_SLUG, FREE_TOPICS } from "@/lib/courses";

export const coursePriceNgn = () => {
  const n = Number(process.env.COURSE_PRICE_NGN);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 500;
};

export interface MyCourses {
  /** False until the database step has been run: then nothing is restricted. */
  enabled: boolean;
  picked: string[];
  paid: string[];
  mine: string[];
  needsPick: boolean;
  sessionStart: string | null;
  pro: boolean;
}

async function isPro(userId: string) {
  const { data } = await getAdminSupabase().from("pro_access").select("expires_at").eq("user_id", userId).maybeSingle();
  return !!data && new Date(data.expires_at).getTime() > Date.now();
}

/** This student's courses for the current session. */
export async function myCourses(userId: string): Promise<MyCourses> {
  const db = getAdminSupabase();
  const [{ data: start, error: e1 }, pro, { data: staff }] = await Promise.all([
    db.rpc("lm_session_start", { p_user: userId }),
    isPro(userId),
    db.rpc("is_lm_staff", { p_user: userId }),
  ]);
  // Legal Mouse staff (fellow admins) have every course.
  if (staff === true) {
    const all = [...COURSE_SLUGS];
    return { enabled: true, picked: all, paid: [], mine: all, needsPick: false, sessionStart: null, pro: true };
  }
  if (e1) {
    console.error("Course selection skipped:", e1.message);
    return { enabled: false, picked: [], paid: [], mine: [], needsPick: false, sessionStart: null, pro };
  }
  let q = db.from("student_courses").select("course, source").eq("user_id", userId);
  const startIso = typeof start === "string" && !start.includes("infinity") ? start : null;
  if (startIso) q = q.gte("created_at", startIso);
  const { data: rows, error } = await q;
  if (error) {
    console.error("Course selection skipped:", error.message);
    return { enabled: false, picked: [], paid: [], mine: [], needsPick: false, sessionStart: null, pro };
  }
  const valid = (rows || []).filter((r) => COURSE_SLUGS.has(r.course));
  const picked = [...new Set(valid.filter((r) => r.source === "pick").map((r) => r.course))];
  const paid = [...new Set(valid.filter((r) => r.source === "paid").map((r) => r.course))];
  return { enabled: true, picked, paid, mine: [...new Set([...picked, ...paid])], needsPick: picked.length === 0, sessionStart: startIso, pro };
}

export type NoteAccess = { ok: true } | { ok: false; reason: "course" | "pro"; course: string; title: string };

/**
 * Can this student open this file? Only Summary Notes are restricted:
 * the note's course must be one of theirs, and topics after the first 5 need Pro.
 * Anything else (cases, statutes, templates) is open.
 */
export async function noteAccess(userId: string, fileUrl: string): Promise<NoteAccess> {
  const db = getAdminSupabase();
  const [{ data: note }, { data: emp }] = await Promise.all([
    db.from("notes").select("id, title, course_tag, created_at").eq("file_url", fileUrl).in("course_tag", allNoteTags()).limit(1).maybeSingle(),
    db.from("employment_notes").select("id, title, topic_order").eq("file_url", fileUrl).limit(1).maybeSingle(),
  ]);
  let course: string | undefined;
  let title = "";
  let index = 0;
  if (note) {
    const folder = folderForTag(note.course_tag);
    if (!folder) return { ok: true };
    course = folder.slug;
    title = note.title;
    const tags = [folderTag(folder), ...(folder.legacyTags || [])];
    const { data: list } = await db.from("notes").select("id").in("course_tag", tags).order("created_at", { ascending: true }).order("id", { ascending: true });
    index = (list || []).findIndex((r) => r.id === note.id);
  } else if (emp) {
    course = EMPLOYMENT_SLUG;
    title = emp.title;
    const { data: list } = await db.from("employment_notes").select("id").order("topic_order", { ascending: true }).order("id", { ascending: true });
    index = (list || []).findIndex((r) => r.id === emp.id);
  } else return { ok: true };

  const mine = await myCourses(userId);
  if (!mine.enabled) return { ok: true };
  if (!mine.mine.includes(course)) return { ok: false, reason: "course", course, title };
  if (index >= FREE_TOPICS && !mine.pro) return { ok: false, reason: "pro", course, title };
  return { ok: true };
}

/** The reply for a locked note. The app opens the "Add course" or "Go Pro" sheet for status 403 with `locked`. */
export function lockedResponse(a: Exclude<NoteAccess, { ok: true }>) {
  return Response.json(
    {
      error: a.reason === "pro" ? "Topic 6 onward is on Pro." : "This note is in a course you haven't added.",
      locked: a.reason,
      course: a.course,
    },
    { status: 403 }
  );
}

