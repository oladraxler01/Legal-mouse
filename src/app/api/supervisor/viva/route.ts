import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { loadOwnedProject } from "@/lib/svServer";
import { assessAnswer, planViva, reportViva } from "@/lib/supervisorDefence";
import type { VivaQuestion, VivaSession } from "@/lib/supervisor";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_FOLLOWUPS = 3;

/**
 * Defence Room. Actions:
 *  start  {projectId, mode, count}  -> plans the panel's questions
 *  answer {sessionId, answer}       -> scores the answer, may add a follow-up, moves on
 *  finish {sessionId}               -> overall report and revision plan
 * Sessions are written by the server only, so scores can't be edited by the student.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const body = await req.json().catch(() => ({}));
  const admin = getAdminSupabase();

  try {
    if (body.action === "start") {
      const loaded = await loadOwnedProject(String(body.projectId || ""), user.id);
      if ("error" in loaded) return loaded.error;
      const count = [5, 8, 12].includes(Number(body.count)) ? Number(body.count) : 8;
      const questions = await planViva(loaded.ctx, loaded.chapters, count);
      if (!questions.length) return Response.json({ error: "The panel couldn't prepare questions. Try again." }, { status: 502 });
      const { data, error } = await admin
        .from("sv_viva_sessions")
        .insert({ project_id: loaded.project.id, owner_id: user.id, mode: body.mode === "voice" ? "voice" : "text", questions })
        .select("*")
        .single();
      if (error) throw error;
      return Response.json({ session: data });
    }

    // answer / finish: load the session and confirm ownership
    const { data: session } = await admin.from("sv_viva_sessions").select("*").eq("id", String(body.sessionId || "")).maybeSingle<VivaSession & { owner_id: string }>();
    if (!session || session.owner_id !== user.id) return Response.json({ error: "Session not found." }, { status: 404 });
    if (session.status === "finished") return Response.json({ session });
    const loaded = await loadOwnedProject(session.project_id, user.id);
    if ("error" in loaded) return loaded.error;

    if (body.action === "answer") {
      const answer = String(body.answer || "").trim();
      if (answer.length < 2) return Response.json({ error: "Give an answer first (or skip)." }, { status: 400 });
      const qs: VivaQuestion[] = [...session.questions];
      const q = qs[session.current];
      if (!q) return Response.json({ error: "No question to answer." }, { status: 400 });
      const followups = qs.filter((x) => x.is_followup).length;
      const skipped = answer === "(skipped)";
      const { feedback, followup } = skipped
        ? { feedback: { score: 0, strengths: [], gaps: ["Question not answered."], model_outline: [], delivery: "" }, followup: null }
        : await assessAnswer(loaded.ctx, loaded.chapters, q, answer, !q.is_followup && followups < MAX_FOLLOWUPS);
      qs[session.current] = { ...q, answer, feedback };
      if (followup) qs.splice(session.current + 1, 0, { id: `${q.id}f`, panel: q.panel, category: q.category, chapter: q.chapter, question: followup, is_followup: true, answer: null, feedback: null });
      const { data, error } = await admin.from("sv_viva_sessions").update({ questions: qs, current: session.current + 1 }).eq("id", session.id).select("*").single();
      if (error) throw error;
      return Response.json({ session: data, feedback, followup });
    }

    if (body.action === "finish") {
      const report = await reportViva(loaded.ctx, session.questions);
      const { data, error } = await admin
        .from("sv_viva_sessions")
        .update({ status: "finished", report, finished_at: new Date().toISOString() })
        .eq("id", session.id)
        .select("*")
        .single();
      if (error) throw error;
      return Response.json({ session: data });
    }

    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    console.error("Viva error:", err);
    return Response.json({ error: (err as Error).message || "The Defence Room hit a problem." }, { status: 502 });
  }
}
