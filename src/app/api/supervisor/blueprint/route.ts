import { getServerSupabase, getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { reviewBlueprint } from "@/lib/supervisorAI";
import type { Blueprint } from "@/lib/supervisor";

export const runtime = "nodejs";
export const maxDuration = 120;

/** AI check that the problem, objectives, questions, method and chapter plan fit together. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { projectId } = await req.json().catch(() => ({}));
  if (!projectId) return Response.json({ error: "Missing project." }, { status: 400 });

  // Read as the user: row level security decides whether they may see it.
  const supabase = await getServerSupabase();
  const { data: project } = await supabase
    .from("sv_projects")
    .select("id, owner_id, title, level, faculty_rules, supervisor_instructions, blueprint")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
  if (project.owner_id !== user.id) return Response.json({ error: "Only the student can run this check." }, { status: 403 });
  const { data: paid } = await supabase.rpc("has_sv_access", { p_kind: "student" });
  if (!paid) return Response.json({ error: "Your Project Supervisor access has expired. Renew it to get new reviews." }, { status: 402 });

  const bp = (project.blueprint || {}) as Blueprint;
  if (!bp.problem?.trim() || !bp.objectives?.length || !bp.questions?.length) {
    return Response.json({ error: "Fill in at least the research problem, objectives and research questions first." }, { status: 400 });
  }
  try {
    const review = await reviewBlueprint(project, bp);
    const { error } = await getAdminSupabase().from("sv_projects").update({ blueprint_review: review }).eq("id", projectId);
    if (error) throw error;
    return Response.json({ review });
  } catch (err) {
    return Response.json({ error: (err as Error).message || "The check failed." }, { status: 502 });
  }
}
