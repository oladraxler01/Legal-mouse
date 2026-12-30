import { getServerSupabase, getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { checkAiWriting } from "@/lib/supervisorAI";
import { toParagraphs, type ChapterReview } from "@/lib/supervisor";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Runs the AI writing check on a reviewed submission and saves it with the review. Only the student can run it. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { submissionId } = await req.json().catch(() => ({}));
  if (!submissionId) return Response.json({ error: "Missing submission." }, { status: 400 });

  const supabase = await getServerSupabase();
  const { data: sub } = await supabase.from("sv_submissions").select("id, project_id, label, content, status, review").eq("id", submissionId).maybeSingle();
  if (!sub) return Response.json({ error: "Submission not found." }, { status: 404 });
  const { data: project } = await supabase.from("sv_projects").select("id, owner_id, title, level").eq("id", sub.project_id).maybeSingle();
  if (!project || project.owner_id !== user.id) return Response.json({ error: "Only the student can run the AI writing check." }, { status: 403 });
  const { data: paid } = await supabase.rpc("has_sv_access", { p_kind: "student" });
  if (!paid) return Response.json({ error: "Your Project Supervisor access has expired. Renew it to run new checks." }, { status: 402 });
  if (!sub.review) return Response.json({ error: "Wait for the review to finish, then run the check." }, { status: 409 });

  const paragraphs = toParagraphs(sub.content || "");
  if (paragraphs.length < 2) return Response.json({ error: "There isn't enough text to check." }, { status: 400 });

  try {
    const check = await checkAiWriting(project, sub.label || "Chapter", paragraphs);
    // Save with the review (fresh copy, so a review written meanwhile isn't lost).
    const admin = getAdminSupabase();
    const { data: fresh } = await admin.from("sv_submissions").select("review").eq("id", sub.id).maybeSingle();
    const review = { ...((fresh?.review || sub.review) as ChapterReview), ai_check: check };
    await admin.from("sv_submissions").update({ review }).eq("id", sub.id);
    return Response.json({ check });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "The check failed. Please try again." }, { status: 502 });
  }
}
