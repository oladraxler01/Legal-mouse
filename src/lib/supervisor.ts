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
  authorities: { citation: string; status: "format_ok" | "format_issue" | "not_verified" | "unknown_authority"; note: string }[];
  questions_to_consider: string[];
  model: string;
}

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
