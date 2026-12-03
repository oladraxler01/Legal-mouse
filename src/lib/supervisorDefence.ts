// AI for the Defence Room (mock viva) and the Final Audit. Server-side only.
import { askJson, INTEGRITY } from "@/lib/supervisorAI";
import { naltPromptBlock } from "@/lib/naltRules";
import type { AuditResult, Blueprint, ChapterReview, VivaFeedback, VivaQuestion, VivaReport } from "@/lib/supervisor";

export interface ProjectContext {
  title: string;
  level?: string | null;
  institution?: string | null;
  nalt_edition: string;
  faculty_rules?: string | null;
  supervisor_instructions?: string | null;
  blueprint: Blueprint;
}

export interface ChapterDigest {
  label: string;
  version: number;
  content: string;
  review: ChapterReview | null;
  decision: string | null;
}

const blueprintText = (bp: Blueprint) =>
  [
    `Problem: ${bp.problem || "-"}`,
    `Aim: ${bp.aim || "-"}`,
    `Objectives: ${(bp.objectives || []).filter(Boolean).map((o, i) => `(${i + 1}) ${o}`).join(" ") || "-"}`,
    `Research questions: ${(bp.questions || []).filter(Boolean).map((q, i) => `(${i + 1}) ${q}`).join(" ") || "-"}`,
    `Scope: ${bp.scope || "-"}`,
    `Methodology: ${bp.methodology || "-"}`,
    `Chapters: ${(bp.chapters || []).map((c) => c.title).join("; ") || "-"}`,
  ].join("\n");

/** Compact view of the project for the examiner: blueprint, each chapter's summary, weak points, and an excerpt. */
function vivaBrief(p: ProjectContext, chapters: ChapterDigest[], excerptChars: number) {
  return `PROJECT: "${p.title}" (${p.level || "LL.B final year"}, ${p.institution || "Nigerian university"})
BLUEPRINT:
${blueprintText(p.blueprint)}

CHAPTERS (latest versions):
${
  chapters.length
    ? chapters
        .map(
          (c) => `## ${c.label} (v${c.version})
Summary: ${c.review?.summary || "not reviewed"}
Open weaknesses: ${(c.review?.issues || []).filter((i) => i.severity === "critical" || i.severity === "major").map((i) => i.title).join("; ") || "none recorded"}
Excerpt: ${c.content.slice(0, excerptChars).replace(/\s+/g, " ")}`
        )
        .join("\n\n")
    : "No chapters submitted yet: question the student on the blueprint and the topic."
}`;
}

const EXAMINER = `You are a panel of examiners at a Nigerian LL.B project defence (viva voce): a Chief Examiner (chairs, asks about the problem, contribution and findings), an Internal Examiner (methodology, structure, authorities, consistency) and an External Examiner (depth, originality, comparative and practical implications).
Ask questions a real panel would ask about THIS project, grounded in its actual content and its known weaknesses. Never invent facts about the project, and never invent authorities. Be firm, fair and professional.
Return ONLY raw JSON, no markdown.`;

export async function planViva(p: ProjectContext, chapters: ChapterDigest[], count: number): Promise<VivaQuestion[]> {
  const prompt = `${vivaBrief(p, chapters, 1800)}

Prepare ${count} viva questions, ordered as a real defence runs: start with the student introducing the research and its problem, then methodology and structure, then the main analysis and authorities, then findings, recommendations and contribution to knowledge. Target the known weaknesses. Mix panels. Each question is one or two sentences, spoken style.
Return: {"questions":[{"panel":"Chief Examiner|Internal Examiner|External Examiner","category":"short label","chapter":"chapter label or null","question":"..."}]}`;
  const { data } = await askJson<{ questions: VivaQuestion[] }>(EXAMINER, prompt, ["gemini-2.5-flash", "gemini-2.5-pro"], 0.6);
  return (data.questions || [])
    .filter((q) => q?.question)
    .slice(0, count)
    .map((q, i) => ({ id: `q${i + 1}`, panel: q.panel || "Chief Examiner", category: q.category || "General", chapter: q.chapter || null, question: q.question, answer: null, feedback: null }));
}

export async function assessAnswer(
  p: ProjectContext,
  chapters: ChapterDigest[],
  q: VivaQuestion,
  answer: string,
  allowFollowup: boolean
): Promise<{ feedback: VivaFeedback; followup: string | null }> {
  const prompt = `${vivaBrief(p, chapters, 1200)}

QUESTION (${q.panel}, ${q.category}${q.chapter ? `, ${q.chapter}` : ""}): ${q.question}
STUDENT'S ANSWER: ${answer.slice(0, 6000) || "(no answer)"}

Assess the answer as the examiner would: does it answer the question, is it accurate in Nigerian law, consistent with the project, specific, and well structured? Score 0-10 (5 = adequate pass, 7 = good, 9+ = excellent). Give a model answer OUTLINE as bullet points drawn from the student's own project: points to cover, not a script, and no invented authorities (say "cite the authority from your Chapter X" instead).
${allowFollowup ? 'If the answer is vague, evasive or wrong, give ONE short follow-up question an examiner would press with; otherwise null.' : "Set followup to null."}
Return: {"score":0,"strengths":["..."],"gaps":["..."],"model_outline":["..."],"delivery":"one sentence on clarity and confidence","followup":"... or null"}`;
  const { data } = await askJson<VivaFeedback & { followup?: string | null }>(EXAMINER, prompt, ["gemini-2.5-flash", "gemini-2.5-pro"], 0.3);
  const score = Math.max(0, Math.min(10, Math.round(Number(data.score) || 0)));
  return {
    feedback: { score, strengths: data.strengths || [], gaps: data.gaps || [], model_outline: data.model_outline || [], delivery: data.delivery || "" },
    followup: allowFollowup && data.followup && String(data.followup).trim().length > 5 ? String(data.followup).trim() : null,
  };
}

export async function reportViva(p: ProjectContext, questions: VivaQuestion[]): Promise<VivaReport> {
  const answered = questions.filter((q) => q.feedback);
  const prompt = `PROJECT: "${p.title}"
VIVA TRANSCRIPT:
${answered.map((q, i) => `${i + 1}. [${q.panel} · ${q.category}] Q: ${q.question}\nA: ${(q.answer || "").slice(0, 1500)}\nScore ${q.feedback!.score}/10. Gaps: ${q.feedback!.gaps.join("; ")}`).join("\n\n")}

Write the panel's overall assessment. Score 0-100 (reflect the per-question scores; unanswered or very weak answers pull it down). Verdict: "ready" (would defend confidently), "nearly_ready" or "not_ready". A revision plan of 3-6 concrete actions, highest priority first, tied to the project.
Return: {"score":0,"verdict":"ready|nearly_ready|not_ready","summary":"2-3 sentences","strengths":["..."],"weaknesses":["..."],"revision_plan":[{"topic":"...","action":"...","priority":"high|medium|low"}]}`;
  const { data } = await askJson<VivaReport>(EXAMINER, prompt, ["gemini-2.5-flash", "gemini-2.5-pro"], 0.2);
  const avg = answered.length ? (answered.reduce((s, q) => s + q.feedback!.score, 0) / answered.length) * 10 : 0;
  const score = Number.isFinite(Number(data.score)) ? Math.round(Number(data.score)) : Math.round(avg);
  return {
    score: Math.max(0, Math.min(100, score)),
    verdict: (["ready", "nearly_ready", "not_ready"] as const).includes(data.verdict) ? data.verdict : avg >= 70 ? "ready" : avg >= 50 ? "nearly_ready" : "not_ready",
    summary: data.summary || "",
    strengths: data.strengths || [],
    weaknesses: data.weaknesses || [],
    revision_plan: (data.revision_plan || []).slice(0, 6),
  };
}

/* ── Final Audit ─────────────────────────────────────────── */
const AUDIT_CHAR_BUDGET = 600_000;

export async function auditProject(p: ProjectContext, chapters: ChapterDigest[], expectedChapters: string[]): Promise<Omit<AuditResult, "missing_chapters">> {
  const per = Math.floor(AUDIT_CHAR_BUDGET / Math.max(1, chapters.length));
  const text = chapters.map((c) => `\n===== ${c.label} (version ${c.version}${c.decision ? `, supervisor: ${c.decision}` : ""}) =====\n${c.content.slice(0, per)}`).join("\n");

  const system = `${INTEGRITY}

You are now doing the FINAL AUDIT of the whole project before submission. Judge the project as one document.
${naltPromptBlock(p.nalt_edition)}

FACULTY / JOURNAL RULES:
${p.faculty_rules?.trim() || "none provided"}

SUPERVISOR'S INSTRUCTIONS:
${p.supervisor_instructions?.trim() || "none provided"}`;

  const prompt = `PROJECT: "${p.title}" (${p.level || "LL.B final year"})
BLUEPRINT:
${blueprintText(p.blueprint)}

EXPECTED CHAPTERS: ${expectedChapters.join("; ")}

FULL TEXT OF THE LATEST VERSION OF EACH SUBMITTED PART:
${text}

Audit across the whole work:
1. Objectives coverage: is each objective/research question actually answered, and where?
2. Cross-chapter consistency: findings in the conclusion match the analysis; terms, names, dates and the scope are used consistently; the same authority is cited the same way throughout; no contradictions; recommendations follow from findings.
3. Structure against the NALT/faculty format (chapters, headings and numbering, abstract, preliminaries if included).
4. Citations and bibliography: footnote style, abolished Latin terms, ibid use, cross-references, short forms; whether a bibliography is present and consistent with footnotes.
5. Supervisor instructions and faculty rules: each one met or not.
6. Integrity risks: unsupported claims, suspicious or unverifiable authorities (mark "check", never claim they are fake).
Build a submission checklist of concrete items, each "pass", "fail" or "check" (check = could not be confirmed from the text, e.g. margins or page count). Include at least: title/topic consistency, abstract, each NALT chapter-structure element, footnote style, bibliography, consistency, supervisor instructions, faculty rules.
Readiness 0-100; verdict "ready_to_submit" only if no fail on a critical item.
Return: {"readiness":0,"verdict":"ready_to_submit|minor_fixes|major_fixes","summary":"3-4 sentences","items":[{"area":"Structure|Consistency|NALT|Bibliography|Preliminaries|Faculty rules|Supervisor|Integrity|Objectives","item":"...","status":"pass|fail|check","note":"specific evidence","chapter":"label or null"}],"consistency":[{"title":"...","explanation":"...","fix":"...","chapters":["..."],"severity":"critical|major|moderate|minor"}],"objectives_coverage":[{"objective":"...","answered_in":["..."],"status":"answered|partly|not_answered"}],"top_fixes":["most important fix first"]}`;

  const { data, model } = await askJson<Omit<AuditResult, "missing_chapters" | "model">>(system, prompt, ["gemini-2.5-pro", "gemini-2.5-flash"], 0.1);
  return {
    readiness: Math.max(0, Math.min(100, Math.round(Number(data.readiness) || 0))),
    verdict: (["ready_to_submit", "minor_fixes", "major_fixes"] as const).includes(data.verdict) ? data.verdict : "major_fixes",
    summary: data.summary || "",
    items: (data.items || []).filter((i) => i?.item),
    consistency: data.consistency || [],
    objectives_coverage: data.objectives_coverage || [],
    top_fixes: data.top_fixes || [],
    model,
  };
}
