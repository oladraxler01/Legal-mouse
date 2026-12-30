// Shared types and constants for Supervisor (AI project supervision).

export type Severity = "critical" | "major" | "moderate" | "minor";
export type RuleSource = "NALT" | "Faculty" | "Supervisor" | "Academic standard";
export type CheckStatus = "checked" | "not_verified";

export interface BlueprintChapter {
  title: string;
  purpose: string;
}

export interface Blueprint {
  problem?: string;
  aim?: string;
  objectives?: string[];
  questions?: string[];
  scope?: string;
  limitations?: string;
  methodology?: string;
  significance?: string;
  chapters?: BlueprintChapter[];
}

export interface BlueprintReview {
  overall: string;
  coherent: boolean;
  issues: ReviewIssue[];
  links: { objective: string; questions: string[]; chapters: string[] }[];
  reviewed_at: string;
}

export interface ReviewIssue {
  id: string;
  severity: Severity;
  area: string; // one of SCORE_AREAS keys or a short label
  title: string;
  explanation: string;
  fix: string;
  paragraphs?: number[]; // 1-based paragraph numbers in the submission
  quote?: string; // short excerpt (verbatim) the issue refers to
  source?: RuleSource;
  rule?: string; // the rule or objective the issue is measured against
  status?: "new" | "still_open" | "resolved";
}

export interface ScoreItem {
  score: number | null; // null = not verified
  status: CheckStatus;
  reason: string;
}

export interface ChapterReview {
  summary: string;
  chapter_function: string; // does the chapter do the job the blueprint gives it?
  scorecard: Record<ScoreArea, ScoreItem>;
  issues: ReviewIssue[];
  resolved_from_previous: { title: string; note: string }[];
  checklist: string[];
  authorities: { citation: string; status: "format_ok" | "format_issue" | "not_verified" | "unknown_authority"; note: string; library?: { id: string; title: string; type: string } | null }[];
  questions_to_consider: string[];
  model: string;
  /** AI writing check, added when the student runs it. */
  ai_check?: AiCheck;
}

/** An estimate of how much of a chapter reads like AI writing, with what to rewrite. Never proof. */
export interface AiCheck {
  score: number; // 0-100
  level: "low" | "medium" | "high";
  summary: string;
  paragraphs: number;
  flagged: { paragraph: number; level: "medium" | "high"; quote: string; why: string; fix: string }[];
  checklist: string[];
  checked_at: string;
}

export const aiLevel = (score: number): AiCheck["level"] => (score >= 60 ? "high" : score >= 30 ? "medium" : "low");

export const SCORE_AREAS = {
  relevance: "Topic relevance",
  legal_accuracy: "Legal accuracy",
  research_depth: "Research depth",
  methodology: "Methodology",
  structure: "Structure",
  nalt: "NALT compliance",
  integrity: "Academic integrity",
} as const;
export type ScoreArea = keyof typeof SCORE_AREAS;

export const SEVERITY: Record<Severity, { label: string; tone: string; dot: string; rank: number; meaning: string }> = {
  critical: { label: "Critical", tone: "bg-red-500/10 text-red-600 border-red-500/30", dot: "bg-red-500", rank: 0, meaning: "Undermines the credibility or defensibility of the project" },
  major: { label: "Major", tone: "bg-orange-500/10 text-orange-600 border-orange-500/30", dot: "bg-orange-500", rank: 1, meaning: "Must be corrected before the work progresses" },
  moderate: { label: "Moderate", tone: "bg-amber-500/10 text-amber-600 border-amber-500/30", dot: "bg-amber-500", rank: 2, meaning: "Affects depth, clarity, organisation or consistency" },
  minor: { label: "Minor", tone: "bg-sky-500/10 text-sky-600 border-sky-500/30", dot: "bg-sky-500", rank: 3, meaning: "Grammar, presentation and small citation corrections" },
};

export const NALT_EDITIONS = [
  { id: "3rd-2022", label: "NALT Uniform Format and Citation Guide (as printed in 2022) · verified" },
  { id: "4th-2025", label: "NALT Citation Guide, 4th edition (2025) · not yet verified" },
] as const;

export const DEFAULT_CHAPTERS: BlueprintChapter[] = [
  { title: "Chapter One: Introduction", purpose: "Background to the study, statement of problem with research questions, aim and objectives, scope and limitations, significance, research methodology, literature review and chapter analysis (NALT format)." },
  { title: "Chapter Two: Conceptual, Theoretical Frameworks and Literature Review", purpose: "Conceptual clarifications, theoretical and historical foundation, and literature review." },
  { title: "Chapter Three: Legal and Institutional Framework", purpose: "Start the main topic: the relevant international, constitutional, statutory and institutional framework in Nigeria. Title it after your topic." },
  { title: "Chapter Four: Analysis", purpose: "Critically analyse the research problem, apply the law, weigh competing positions and answer the research questions. Title it after your topic." },
  { title: "Chapter Five: Conclusion", purpose: "Summary of findings, recommendations, contributions to knowledge, areas for further studies and conclusion (NALT format)." },
];

export function chapterLabel(index: number, chapters?: BlueprintChapter[]) {
  if (index === 0) return "Research proposal";
  return chapters?.[index - 1]?.title || `Chapter ${index}`;
}

export function countBySeverity(issues: ReviewIssue[] = []) {
  const c: Record<Severity, number> = { critical: 0, major: 0, moderate: 0, minor: 0 };
  for (const i of issues) if (i.status !== "resolved" && c[i.severity] !== undefined) c[i.severity]++;
  return c;
}

/** Split a chapter into numbered paragraphs (the unit every comment refers to). */
export function toParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n|\n(?=\s{0,3}(?:\d+(?:\.\d+)*\.?|[A-Z][A-Z ]{4,}$))/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 0);
}

export const MAX_SUBMISSION_CHARS = 120_000; // about 18–20k words

/* ── Defence Room (mock viva) ─────────────────────────────── */
export type VivaPanel = "Chief Examiner" | "Internal Examiner" | "External Examiner";

export interface VivaFeedback {
  score: number; // 0-10
  strengths: string[];
  gaps: string[];
  model_outline: string[]; // points a strong answer would cover (an outline, not a script)
  delivery?: string; // clarity, confidence, structure of the spoken/written answer
}

export interface VivaQuestion {
  id: string;
  panel: VivaPanel;
  category: string; // e.g. "Research problem", "Methodology", "Authorities", "Findings", "Originality"
  chapter?: string | null;
  question: string;
  is_followup?: boolean;
  answer?: string | null;
  feedback?: VivaFeedback | null;
}

export interface VivaReport {
  score: number; // 0-100
  verdict: "ready" | "nearly_ready" | "not_ready";
  summary: string;
  strengths: string[];
  weaknesses: string[];
  revision_plan: { topic: string; action: string; priority: "high" | "medium" | "low" }[];
}

export interface VivaSession {
  id: string;
  project_id: string;
  mode: "text" | "voice";
  status: "active" | "finished";
  questions: VivaQuestion[];
  current: number;
  report: VivaReport | null;
  created_at: string;
  finished_at: string | null;
}

/* ── Final Audit ──────────────────────────────────────────── */
export type AuditStatus = "pass" | "fail" | "check";

export interface AuditItem {
  area: string; // Structure, Consistency, NALT, Bibliography, Preliminaries, Faculty rules, Supervisor, Integrity
  item: string;
  status: AuditStatus;
  note: string;
  chapter?: string | null;
}

export interface AuditResult {
  readiness: number; // 0-100
  verdict: "ready_to_submit" | "minor_fixes" | "major_fixes";
  summary: string;
  items: AuditItem[];
  consistency: { title: string; explanation: string; fix: string; chapters: string[]; severity: Severity }[];
  objectives_coverage: { objective: string; answered_in: string[]; status: "answered" | "partly" | "not_answered" }[];
  top_fixes: string[];
  missing_chapters: string[];
  model: string;
}

export interface AuditRow {
  id: string;
  project_id: string;
  status: "running" | "done" | "failed";
  result: AuditResult | null;
  created_at: string;
  finished_at: string | null;
}
