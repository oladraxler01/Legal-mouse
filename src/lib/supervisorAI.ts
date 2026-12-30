import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import { claudeText, tryClaude } from "@/lib/claude";
import { naltPromptBlock } from "@/lib/naltRules";
import { SCORE_AREAS, aiLevel, type AiCheck, type Blueprint, type BlueprintReview, type ChapterReview, type ReviewIssue } from "@/lib/supervisor";

const KEYS = () =>
  [process.env.GOOGLE_GENERATIVE_AI_API_KEY, process.env.NEXT_PUBLIC_GEMINI_API_KEY, process.env.GEMINI_API_KEY_BACKUP, process.env.GEMINI_API_KEY_EMERGENCY].filter(Boolean) as string[];

function parseJson<T>(text: string): T {
  const clean = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  return JSON.parse(clean.slice(start, end + 1)) as T;
}

/** Calls Gemini with key rotation and one retry on malformed JSON. Falls back from Pro to Flash. */
export async function askJson<T>(system: string, prompt: string, models: string[], temperature = 0.2): Promise<{ data: T; model: string }> {
  const viaClaude = await tryClaude("supervisor", async () => {
    const text = await claudeText({ tier: "fast", system, prompt, maxTokens: 16000 });
    return parseJson<T>(text);
  });
  if (viaClaude) return { data: viaClaude, model: "claude" };

  const keys = KEYS();
  if (!keys.length) throw new Error("The AI service isn't configured.");
  let lastError: unknown = null;
  for (const model of models) {
    for (const key of keys) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const google = createGoogleGenerativeAI({ apiKey: key });
          const { text } = await generateText({ model: google(model), system, prompt, temperature });
          return { data: parseJson<T>(text), model };
        } catch (err) {
          lastError = err;
          const msg = String((err as Error)?.message || err);
          if (/429|quota|rate/i.test(msg)) break; // try the next key
          if (err instanceof SyntaxError) continue; // malformed JSON: retry once
          break;
        }
      }
    }
  }
  console.error("Supervisor AI failed:", lastError);
  throw new Error("The AI supervisor couldn't complete the review. Please try again in a minute.");
}

export const INTEGRITY = `You are Legal Mouse Supervisor, a rigorous academic project supervisor for Nigerian law students (LL.B long essays/projects).
Your job is quality control and academic guidance, NOT writing the project.
Absolute rules:
- Never invent a case, statute, section, page number, quotation, publisher, law report citation or pinpoint reference.
- Never write replacement paragraphs for the student. Explain what is wrong and how to fix it; the student writes.
- Distinguish what you checked from what you could not verify. If you cannot confirm an authority exists or says what is claimed, mark it "not_verified" and tell the student to check the primary source. Plausible is not verified.
- Be specific and evidence-based: point to paragraph numbers and short verbatim quotes. Never give vague praise ("good work") or vague criticism ("improve your analysis").
- Apply Nigerian law and Nigerian academic conventions. Do not assume every faculty has identical rules.
- A high overall impression must never hide a critical defect.
Return ONLY raw JSON, no markdown.`;

/* ── Blueprint coherence ─────────────────────────────────── */
export async function reviewBlueprint(project: { title: string; level?: string | null; faculty_rules?: string | null; supervisor_instructions?: string | null }, bp: Blueprint) {
  const system = `${INTEGRITY}

Task: check whether the research blueprint is logically coherent: the research problem, aim, specific objectives, research questions, scope, limitations, methodology and chapter plan must correspond. Every objective needs at least one research question and a chapter that answers it; the methodology must suit the questions; the scope must be workable at LL.B level.

Severity: critical (undermines the project, e.g. a question no chapter answers, an unsuitable method), major (must fix before drafting), moderate (clarity/organisation), minor (wording).

JSON shape:
{"overall": "2-4 sentence assessment", "coherent": boolean,
 "issues": [{"id":"b1","severity":"critical|major|moderate|minor","area":"short label","title":"short title","explanation":"what is wrong and why it matters","fix":"what the student should do","rule":"the element it is measured against","source":"Academic standard|Faculty|Supervisor"}],
 "links": [{"objective":"objective text (shortened)","questions":["matching research question(s)"],"chapters":["chapter title(s) that will answer it"]}]}`;
  const prompt = `Approved title: ${project.title}
Level: ${project.level || "not stated"}
Faculty rules: ${project.faculty_rules || "none provided"}
Supervisor's instructions: ${project.supervisor_instructions || "none provided"}

Blueprint:
${JSON.stringify(bp, null, 2)}`;
  const { data } = await askJson<Omit<BlueprintReview, "reviewed_at">>(system, prompt, ["gemini-2.5-flash"]);
  return { ...data, reviewed_at: new Date().toISOString() } as BlueprintReview;
}

/* ── Chapter review ──────────────────────────────────────── */
export interface ReviewContext {
  project: { title: string; level?: string | null; institution?: string | null; faculty?: string | null; nalt_edition: string; faculty_rules?: string | null; supervisor_instructions?: string | null };
  blueprint: Blueprint;
  label: string;
  chapterPurpose: string;
  paragraphs: string[];
  studentNote?: string | null;
  previousIssues: ReviewIssue[]; // open issues from the previous version of this chapter
  humanComments: string[]; // the human supervisor's comments on earlier versions
}

export async function reviewChapter(ctx: ReviewContext): Promise<ChapterReview> {
  const areas = Object.entries(SCORE_AREAS).map(([k, v]) => `"${k}" (${v})`).join(", ");
  const system = `${INTEGRITY}

Task: supervise this submission like a demanding human project supervisor.
Check, in order:
1. Topic relevance and drift: assess each section against the approved title, research problem, objectives and questions. Flag tangents, unnecessary history, repetition, irrelevant authorities and content that does not advance the research; say whether to remove, relocate, narrow or rewrite.
2. Chapter function: does the chapter do the job the blueprint assigns it ("${ctx.chapterPurpose}")?
3. Legal accuracy and authority: are legal propositions supported by appropriate authority (Constitution, statutes, reported cases, treaties, then credible secondary sources)? Is the authority binding or persuasive where relevant? Might the law have changed (e.g. amended statutes, newer Supreme Court decisions)? Never confirm an authority you cannot verify.
4. Critical analysis: description vs analysis; competing positions; application to the research problem; counterarguments; reasoned findings. Challenge unsupported conclusions.
5. Methodology: is the stated methodology actually reflected in the work?
6. Structure: logical order, headings, coherence; recommend moving/splitting sections.
7. NALT and faculty compliance (citations, footnotes, headings, bibliography) — see the guide block below. Every compliance issue names its source: "NALT", "Faculty" or "Supervisor".
8. Academic integrity: flag possible unattributed material or untraceable sources FOR INVESTIGATION (never accuse).
9. Previous feedback: for each open issue from the previous version, decide whether this version resolves it.

Scorecard areas: ${areas}. Score each 0-100 with a reason that cites evidence. If an area could not be properly checked, set "score": null and "status": "not_verified" — never "passed" by default. If any critical issue exists, no score may exceed 60 in its area.

Severity: critical (fabricated or untraceable authority, research question never addressed, fundamentally unsuitable method), major (serious drift, inadequate analysis, major authority gap), moderate (depth, clarity, organisation, consistency), minor (grammar, presentation, small citation fixes).

${naltPromptBlock(ctx.project.nalt_edition)}

JSON shape:
{"summary": "3-5 sentence overall assessment",
 "chapter_function": "1-3 sentences on whether the chapter performs its assigned function",
 "scorecard": {"relevance":{"score":0-100|null,"status":"checked|not_verified","reason":"..."}, ... every area ...},
 "issues": [{"id":"i1","severity":"critical|major|moderate|minor","area":"one scorecard key","title":"short title","explanation":"what is wrong and why it matters","fix":"precise action for the student (do not write it for them)","paragraphs":[numbers],"quote":"short verbatim excerpt","source":"NALT|Faculty|Supervisor|Academic standard","rule":"objective/question/rule it is measured against","status":"new|still_open"}],
 "resolved_from_previous": [{"title":"previous issue title","note":"how it was resolved"}],
 "checklist": ["ordered correction checklist, most serious first"],
 "authorities": [{"citation":"as written by the student","status":"format_ok|format_issue|not_verified|unknown_authority","note":"what to check"}],
 "questions_to_consider": ["2-4 probing questions a supervisor or examiner would ask about this chapter"]}
List issues most serious first. Use "still_open" for previous issues that remain.`;

  const numbered = ctx.paragraphs.map((p, i) => `[${i + 1}] ${p}`).join("\n\n");
  const prompt = `PROJECT
Approved title: ${ctx.project.title}
Institution / faculty: ${[ctx.project.institution, ctx.project.faculty].filter(Boolean).join(", ") || "not stated"}
Level: ${ctx.project.level || "not stated"}

BLUEPRINT
${JSON.stringify(ctx.blueprint, null, 2)}

FACULTY RULES (source "Faculty"):
${ctx.project.faculty_rules || "none provided"}

SUPERVISOR'S INSTRUCTIONS (source "Supervisor"):
${ctx.project.supervisor_instructions || "none provided"}
${ctx.humanComments.length ? `\nHUMAN SUPERVISOR'S EARLIER COMMENTS:\n${ctx.humanComments.map((c) => `- ${c}`).join("\n")}` : ""}

OPEN ISSUES FROM THE PREVIOUS VERSION:
${ctx.previousIssues.length ? ctx.previousIssues.map((i) => `- [${i.severity}] ${i.title}: ${i.explanation}`).join("\n") : "none (first submission of this chapter)"}

SUBMISSION: ${ctx.label}
Student's note: ${ctx.studentNote || "none"}
Text, with numbered paragraphs:
${numbered}`;

  const { data, model } = await askJson<ChapterReview>(system, prompt, ["gemini-2.5-pro", "gemini-2.5-flash"]);
  // Normalise: every area present, ids unique, issues sorted by severity.
  const rank = { critical: 0, major: 1, moderate: 2, minor: 3 } as const;
  const scorecard = { ...data.scorecard };
  for (const k of Object.keys(SCORE_AREAS) as (keyof typeof SCORE_AREAS)[]) {
    if (!scorecard[k]) scorecard[k] = { score: null, status: "not_verified", reason: "Not assessed in this review." };
  }
  const issues = (data.issues || [])
    .filter((i) => i && rank[i.severity] !== undefined)
    .map((i, n) => ({ ...i, id: `i${n + 1}` }))
    .sort((a, b) => rank[a.severity] - rank[b.severity]);
  return {
    summary: data.summary || "",
    chapter_function: data.chapter_function || "",
    scorecard,
    issues,
    resolved_from_previous: data.resolved_from_previous || [],
    checklist: data.checklist || [],
    authorities: data.authorities || [],
    questions_to_consider: data.questions_to_consider || [],
    model,
  };
}

/* ── AI writing check ─────────────────────────────────── */
export async function checkAiWriting(project: { title: string; level?: string | null }, label: string, paragraphs: string[]) {
  const system = `You review LL.B project chapters by Nigerian law students and estimate which paragraphs read like unedited AI-generated text.
You cannot know for certain who wrote anything. Give an honest estimate from the writing itself and never accuse the student.
Signals of AI-like writing: generic filler ("in today's ever-evolving landscape", "it is crucial to note", "plays a pivotal role", "delve", "furthermore… in conclusion"), smooth but empty sentences, claims with no Nigerian authority or pinpoint citation, text that could be about any country, repeated structure, lists without analysis, invented-sounding citations.
Signals of a student's own writing: specific Nigerian cases, statutes and sections; the student's own argument and opinion; links to their research questions; natural variation (small errors are normal and NOT evidence either way).
Many Nigerian students write formal English: formality alone is not a sign of AI.
For each flagged paragraph give a short verbatim quote (under 25 words), why it reads like AI, and a concrete fix the student can do themselves. Never rewrite the paragraph for them.
Return ONLY raw JSON: {"score": 0-100 (share of the chapter that reads AI-like, weighted by length), "summary": one or two plain sentences, "flagged": [{"paragraph": number, "level": "medium"|"high", "quote": "...", "why": "...", "fix": "..."}], "checklist": [3-5 short actions]}. Flag at most 12 paragraphs, highest first. If nothing reads AI-like, return a low score and an empty list.`;
  const prompt = `Project: ${project.title}${project.level ? ` (${project.level})` : ""}
Chapter: ${label}

${paragraphs.map((p, i) => `[${i + 1}] ${p}`).join("\n\n").slice(0, 110_000)}`;
  const { data } = await askJson<{ score: number; summary: string; flagged: AiCheck["flagged"]; checklist: string[] }>(system, prompt, ["gemini-2.5-flash", "gemini-2.5-pro"], 0.1);
  const score = Math.max(0, Math.min(100, Math.round(Number(data.score) || 0)));
  const flagged = (Array.isArray(data.flagged) ? data.flagged : [])
    .filter((f) => f && Number(f.paragraph) >= 1 && Number(f.paragraph) <= paragraphs.length)
    .slice(0, 12)
    .map((f) => ({ paragraph: Number(f.paragraph), level: f.level === "high" ? ("high" as const) : ("medium" as const), quote: String(f.quote || "").slice(0, 220), why: String(f.why || ""), fix: String(f.fix || "") }));
  const check: AiCheck = {
    score,
    level: aiLevel(score),
    summary: String(data.summary || ""),
    paragraphs: paragraphs.length,
    flagged,
    checklist: (Array.isArray(data.checklist) ? data.checklist : []).map(String).slice(0, 6),
    checked_at: new Date().toISOString(),
  };
  return check;
}
