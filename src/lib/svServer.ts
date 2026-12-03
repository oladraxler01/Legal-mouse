// Server-side helpers shared by the Supervisor API routes.
import { getServerSupabase } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { DEFAULT_CHAPTERS, chapterLabel, type Blueprint, type ChapterReview } from "@/lib/supervisor";
import type { ChapterDigest, ProjectContext } from "@/lib/supervisorDefence";

/** Loads a project the signed-in user owns, checks paid access, and digests the latest version of each part. */
export async function loadOwnedProject(projectId: string, userId: string) {
  const supabase = await getServerSupabase();
  const { data: project } = await supabase
    .from("sv_projects")
    .select("id, owner_id, title, level, institution, nalt_edition, faculty_rules, supervisor_instructions, blueprint")
    .eq("id", projectId)
    .maybeSingle();
  if (!project || project.owner_id !== userId) return { error: Response.json({ error: "Only the student can do this." }, { status: 403 }) };
  const { data: paid } = await supabase.rpc("has_sv_access", { p_kind: "student" });
  if (!paid) return { error: Response.json({ error: "Your Project Supervisor access has expired. Renew it to continue." }, { status: 402 }) };

  const admin = getAdminSupabase();
  const { data: subs } = await admin
    .from("sv_submissions")
    .select("chapter_index, label, version, content, review, decision")
    .eq("project_id", projectId)
    .order("chapter_index")
    .order("version", { ascending: false });
  const latest = new Map<number, ChapterDigest & { index: number }>();
  for (const s of subs || []) {
    if (!latest.has(s.chapter_index)) latest.set(s.chapter_index, { index: s.chapter_index, label: s.label, version: s.version, content: s.content, review: s.review as ChapterReview | null, decision: s.decision });
  }
  const bp = (project.blueprint || {}) as Blueprint;
  const chapterPlan = bp.chapters?.length ? bp.chapters : DEFAULT_CHAPTERS;
  const ctx: ProjectContext = { ...project, blueprint: bp };
  const chapters = [...latest.values()].sort((a, b) => a.index - b.index);
  const expected = chapterPlan.map((_, i) => chapterLabel(i + 1, chapterPlan));
  const missing = chapterPlan.map((_, i) => i + 1).filter((i) => !latest.has(i)).map((i) => chapterLabel(i, chapterPlan));
  return { project, ctx, chapters, expected, missing, admin };
}
