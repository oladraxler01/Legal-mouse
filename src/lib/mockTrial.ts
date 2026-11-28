/* Mock trial seats, labels and rules shared by the create, join and lobby pages. */

export type TrialCaseType = "criminal" | "civil" | "hybrid" | "arbitration";

export const CASE_TYPE_LABELS: Record<TrialCaseType, string> = {
  criminal: "Criminal",
  civil: "Civil",
  hybrid: "Hybrid",
  arbitration: "Arbitration",
};

export type SeatGroup = "bench" | "prosecution" | "defence" | "officers" | "prosecution_witnesses" | "defence_witnesses";

export interface SeatDef {
  key: string;
  group: SeatGroup;
  label: string;
  short: string;
}

/** Side names change with the type of case. */
function sides(type: TrialCaseType) {
  return type === "criminal"
    ? { a: "Prosecution", b: "Defence", aWitness: "Prosecution Witness", bWitness: "Defence Witness" }
    : { a: "Claimant", b: "Respondent", aWitness: "Claimant Witness", bWitness: "Respondent Witness" };
}

/** Every seat in a trial of this type, in courtroom order. */
export function seatsFor(type: TrialCaseType): SeatDef[] {
  const s = sides(type);
  const presiding = type === "arbitration" ? "Arbitrator" : "Judge";
  const counselA = type === "criminal" ? "Prosecution Counsel" : `Counsel for the ${s.a}`;
  const counselB = type === "criminal" ? "Defence Counsel" : `Counsel for the ${s.b}`;
  const seats: SeatDef[] = [
    { key: "judge", group: "bench", label: presiding, short: presiding },
    { key: "lead_prosecution", group: "prosecution", label: `Lead ${counselA}`, short: `Lead (${s.a})` },
    { key: "junior_prosecution", group: "prosecution", label: `Junior ${counselA}`, short: `Junior (${s.a})` },
    { key: "lead_defence", group: "defence", label: `Lead ${counselB}`, short: `Lead (${s.b})` },
    { key: "junior_defence", group: "defence", label: `Junior ${counselB}`, short: `Junior (${s.b})` },
    { key: "clerk", group: "officers", label: type === "arbitration" ? "Tribunal Clerk" : "Court Clerk", short: "Clerk" },
    { key: "registrar", group: "officers", label: type === "arbitration" ? "Tribunal Registrar" : "Court Registrar", short: "Registrar" },
  ];
  for (let i = 1; i <= 10; i++) seats.push({ key: `pw${i}`, group: "prosecution_witnesses", label: `${s.aWitness} ${i}`, short: `${s.a.charAt(0)}W${i}` });
  for (let i = 1; i <= 10; i++) seats.push({ key: `dw${i}`, group: "defence_witnesses", label: `${s.bWitness} ${i}`, short: `${s.b.charAt(0)}W${i}` });
  return seats;
}

export function groupTitles(type: TrialCaseType): Record<SeatGroup, string> {
  const s = sides(type);
  return {
    bench: type === "arbitration" ? "The Tribunal" : "The Bench",
    prosecution: type === "criminal" ? "Prosecution" : `${s.a}'s Counsel`,
    defence: type === "criminal" ? "Defence" : `${s.b}'s Counsel`,
    officers: type === "arbitration" ? "Tribunal Officers" : "Court Officers",
    prosecution_witnesses: `${s.a} Witnesses`,
    defence_witnesses: `${s.b} Witnesses`,
  };
}

export function seatLabel(type: TrialCaseType, key: string | null | undefined): string {
  if (!key) return "";
  if (key === "audience") return "Audience";
  return seatsFor(type).find((s) => s.key === key)?.label || key;
}

/** Shown with every invite link and on the join page. */
export const MOCK_TRIAL_RULES = [
  "Be on time: counsel, witnesses and court officers can only join within 25 minutes of the start time. The audience can join at any time.",
  "Choose one seat and stay in your role for the whole hearing.",
  "Speak only when the Judge (or Arbitrator) gives you the floor, and address the bench properly: \"My Lord\" in court, \"Learned Arbitrator\" in arbitration.",
  "Witnesses answer only the questions put to them and must not coach or be coached.",
  "Audience members listen quietly and do not interrupt the proceedings.",
  "Be respectful. No insults, harassment or offensive language. The creator may remove anyone who breaks these rules.",
  "If no one takes the Judge's seat within 30 minutes of the start time, an AI Judge presides.",
  "Do not record the hearing without the consent of every participant.",
];

export function inviteMessage(title: string, scheduledAt: string, link: string) {
  const when = new Date(scheduledAt).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" });
  return [
    `⚖️ You're invited to a Legal Mouse mock trial: ${title}`,
    `🗓️ ${when}`,
    ``,
    `Pick your seat (Judge, Counsel, Witness, Clerk, Registrar or Audience): ${link}`,
    ``,
    `Rules:`,
    ...MOCK_TRIAL_RULES.map((r, i) => `${i + 1}. ${r}`),
  ].join("\n");
}

/** Joining window and AI-judge timing, from the trial's schedule. */
export function trialTiming(scheduledAt: string, joinWindowMinutes = 25, aiJudgeAfterMinutes = 30, now = Date.now()) {
  const start = new Date(scheduledAt).getTime();
  const joinCloses = start + joinWindowMinutes * 60000;
  const aiJudgeAt = start + aiJudgeAfterMinutes * 60000;
  return {
    start,
    joinCloses,
    aiJudgeAt,
    started: now >= start,
    joinOpen: now <= joinCloses,
    aiJudgeDue: now >= aiJudgeAt,
  };
}

export function formatCountdown(ms: number) {
  if (ms <= 0) return "now";
  const total = Math.floor(ms / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export interface TrialSeatRow {
  seat: string;
  user_id: string;
  name: string;
}

export interface TrialDetails {
  id: string;
  title: string;
  case_type: TrialCaseType;
  source: "ai" | "custom";
  scenario_id: string | null;
  scheduled_at: string;
  status: "scheduled" | "live" | "ended" | "cancelled";
  current_stage: number;
  ai_judge: boolean;
  join_window_minutes: number;
  ai_judge_after_minutes: number;
  invite_code: string | null;
  is_creator: boolean;
  creator_name: string;
  server_now: string;
  case_file: {
    facts: string | null;
    parties: string | null;
    issues: string | null;
    statutes: string | null;
    case_law: string | null;
    other_info: string | null;
  } | null;
  my_seat: string | null;
  seats: TrialSeatRow[];
  audience: { user_id: string; name: string }[];
}
