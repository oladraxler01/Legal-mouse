import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { loadOwnedProject } from "@/lib/svServer";
import { auditProject } from "@/lib/supervisorDefence";
import type { AuditItem, AuditResult } from "@/lib/supervisor";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Final Audit of the whole project. Stored by the server only. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { projectId } = await req.json().catch(() => ({}));
  const loaded = await loadOwnedProject(String(projectId || ""), user.id);
  if ("error" in loaded) return loaded.error;
  const { admin, chapters, missing, expected, ctx, project } = loaded;
  if (!chapters.length) return Response.json({ error: "Submit at least one chapter before running the Final Audit." }, { status: 400 });

  const { data: running } = await admin.from("sv_audits").select("id, created_at").eq("project_id", project.id).eq("status", "running").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (running && Date.now() - new Date(running.created_at).getTime() < 6 * 60_000) return Response.json({ error: "An audit is already running." }, { status: 409 });

  const { data: row, error: insErr } = await admin.from("sv_audits").insert({ project_id: project.id }).select("id").single();
  if (insErr) return Response.json({ error: insErr.message }, { status: 500 });

  try {
    const ai = await auditProject(ctx, chapters, expected);
    // Facts the app knows for certain go first, so the checklist never depends on the AI for them.
    const facts: AuditItem[] = [
      ...expected.map((label) => ({
        area: "Structure",
        item: `${label} submitted`,
        status: (missing.includes(label) ? "fail" : "pass") as AuditItem["status"],
        note: missing.includes(label) ? "Not submitted to Supervisor yet." : `Version ${chapters.find((c) => c.label === label)?.version ?? "?"} audited.`,
        chapter: label,
      })),
      ...chapters.map((c) => {
        const open = (c.review?.issues || []).filter((i) => i.severity === "critical" && i.status !== "resolved").length;
        return { area: "Supervisor", item: `${c.label}: no open critical issues`, status: (c.review ? (open ? "fail" : "pass") : "check") as AuditItem["status"], note: c.review ? (open ? `${open} critical issue(s) open in the last review.` : "None open in the last review.") : "Latest version not reviewed yet.", chapter: c.label };
      }),
      ...chapters.map((c) => ({
        area: "Supervisor",
        item: `${c.label}: approved by your supervisor`,
        status: (c.decision === "approved" ? "pass" : c.decision === "returned" ? "fail" : "check") as AuditItem["status"],
        note: c.decision === "approved" ? "Approved." : c.decision === "returned" ? "Returned for corrections." : "No decision recorded in Legal Mouse.",
        chapter: c.label,
      })),
    ];
    const result: AuditResult = { ...ai, items: [...facts, ...ai.items], missing_chapters: missing };
    if (missing.length && result.verdict === "ready_to_submit") result.verdict = "major_fixes";
    await admin.from("sv_audits").update({ status: "done", result, finished_at: new Date().toISOString() }).eq("id", row.id);
    return Response.json({ id: row.id, result });
  } catch (err) {
    await admin.from("sv_audits").update({ status: "failed", finished_at: new Date().toISOString() }).eq("id", row.id);
    return Response.json({ error: (err as Error).message || "The audit failed." }, { status: 502 });
  }
}
