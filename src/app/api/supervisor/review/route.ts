import { getServerSupabase, getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { reviewChapter } from "@/lib/supervisorAI";
import { matchAuthorities } from "@/lib/authorityMatch";
import { DEFAULT_CHAPTERS, toParagraphs, type Blueprint, type ChapterReview } from "@/lib/supervisor";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Runs the AI supervision of one submission and stores the report (server-side only, so it can't be forged). */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { submissionId } = await req.json().catch(() => ({}));
  if (!submissionId) return Response.json({ error: "Missing submission." }, { status: 400 });

  const supabase = await getServerSupabase();
  const { data: sub } = await supabase
    .from("sv_submissions")
    .select("id, project_id, chapter_index, label, version, content, note, status, reviewed_at")
    .eq("id", submissionId)
    .maybeSingle();
  if (!sub) return Response.json({ error: "Submission not found." }, { status: 404 });
  const { data: project } = await supabase
    .from("sv_projects")
    .select("id, owner_id, title, level, institution, faculty, nalt_edition, faculty_rules, supervisor_instructions, blueprint")
    .eq("id", sub.project_id)
    .maybeSingle();
  if (!project || project.owner_id !== user.id) return Response.json({ error: "Only the student can request a review." }, { status: 403 });
  const { data: paid } = await supabase.rpc("has_sv_access", { p_kind: "student" });
  if (!paid) return Response.json({ error: "Your Project Supervisor access has expired. Renew it to get new reviews." }, { status: 402 });
  // A review that started less than 6 minutes ago is still running (reviewed_at holds the start time while reviewing).
  if (sub.status === "reviewing" && sub.reviewed_at && Date.now() - new Date(sub.reviewed_at).getTime() < 6 * 60_000) {
    return Response.json({ error: "This submission is already being reviewed." }, { status: 409 });
  }

  const admin = getAdminSupabase();
  await admin.from("sv_submissions").update({ status: "reviewing", reviewed_at: new Date().toISOString() }).eq("id", sub.id);

  // Previous version of the same chapter: carry its open issues forward so fixes are tracked.
  const { data: prev } = await admin
    .from("sv_submissions")
    .select("review, version")
    .eq("project_id", sub.project_id)
    .eq("chapter_index", sub.chapter_index)
    .lt("version", sub.version)
    .eq("status", "reviewed")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const previousIssues = ((prev?.review as ChapterReview | null)?.issues || []).filter((i) => i.status !== "resolved");

  // The human supervisor's comments (anyone other than the student).
  const { data: comments } = await admin
    .from("sv_comments")
    .select("body, author_id")
    .eq("project_id", sub.project_id)
    .neq("author_id", project.owner_id)
    .order("created_at", { ascending: false })
    .limit(20);

  const bp = (project.blueprint || {}) as Blueprint;
  const chapters = bp.chapters?.length ? bp.chapters : DEFAULT_CHAPTERS;
  const purpose =
    sub.chapter_index === 0
      ? "A research proposal: background, problem, aim, objectives, questions, scope, methodology, significance, preliminary literature review and chapter outline."
      : chapters[sub.chapter_index - 1]?.purpose || "A chapter of the project.";

  try {
    const review = await reviewChapter({
      project,
      blueprint: bp,
      label: sub.label,
      chapterPurpose: purpose,
      paragraphs: toParagraphs(sub.content),
      studentNote: sub.note,
      previousIssues,
      humanComments: (comments || []).map((c) => c.body),
    });
    // Cross-check cited authorities against the Legal Mouse library (best effort).
    try {
      const matches = await matchAuthorities(admin, review.authorities.map((a) => a.citation));
      review.authorities = review.authorities.map((a, i) => ({ ...a, library: matches[i] || null }));
    } catch (e) {
      console.error("Authority cross-check failed:", e);
    }
    const { error } = await admin
      .from("sv_submissions")
      .update({ review, status: "reviewed", reviewed_at: new Date().toISOString() })
      .eq("id", sub.id);
    if (error) throw error;
    await admin.from("sv_projects").update({ updated_at: new Date().toISOString() }).eq("id", sub.project_id);
    return Response.json({ review });
  } catch (err) {
    await admin.from("sv_submissions").update({ status: "failed" }).eq("id", sub.id);
    return Response.json({ error: (err as Error).message || "The review failed." }, { status: 502 });
  }
}
