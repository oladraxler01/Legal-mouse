import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { limitResponse, spendQuota } from "@/lib/pro";
import { claudeObject, tryClaude } from "@/lib/claude";

export const maxDuration = 120;

/* Final judgment for a live mock trial with friends, from the transcript the AI Judge heard. */

type Line = { from: string; seat: string; text: string };

const schema = z.object({
  outcome: z.string().describe('Short upper-case verdict, e.g. "JUDGMENT FOR THE PROSECUTION", "CLAIM SUCCEEDS IN PART", "AWARD FOR THE CLAIMANT"'),
  winner: z.string().describe('The side that won, e.g. "Prosecution", "Defence", "Claimant", "Respondent", or "Neither side"'),
  summary: z.string().describe("One or two sentences explaining the outcome"),
  judgment: z
    .array(z.string())
    .describe("The judgment in 2 to 5 short paragraphs in the voice of the bench: each issue, the rule, and the finding. Wrap each finding in **double asterisks**."),
  counsel: z
    .array(
      z.object({
        name: z.string().describe("The speaker's name exactly as in the transcript"),
        side: z.string().describe("Their seat or side, as in the transcript"),
        score: z.number().int().describe("0 to 100 for advocacy: law, authority, structure and etiquette"),
        strength: z.string().describe("One sentence on what they did well"),
        improve: z.string().describe("One sentence on what to improve"),
      })
    )
    .describe("One entry per counsel who spoke. Do not score witnesses, the clerk or the audience."),
  authorities: z
    .array(z.object({ name: z.string().describe("Statute and section, or a well-known case"), why: z.string().describe("One sentence") }))
    .describe("Up to 4 authorities worth studying"),
});

export type TrialJudgment = z.infer<typeof schema>;

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const quota = await spendQuota(user.id, "coach_turns");
  if (!quota.ok) return limitResponse("coach", quota);

  const body = await req.json().catch(() => ({}));
  const lines: Line[] = Array.isArray(body.lines)
    ? body.lines
        .filter((l: Line) => l && typeof l.text === "string" && typeof l.from === "string")
        .map((l: Line) => ({ from: l.from.slice(0, 80), seat: String(l.seat || "").slice(0, 40), text: l.text.slice(0, 2000) }))
        .slice(-400)
    : [];
  if (lines.length < 3) return Response.json({ error: "The AI Judge hasn't heard enough of the trial yet." }, { status: 400 });

  const caseNature = ["CRIMINAL", "CIVIL", "HYBRID", "ARBITRATION"].includes(body.caseNature) ? body.caseNature : "CRIMINAL";
  const arb = caseNature === "ARBITRATION";
  const title = typeof body.title === "string" ? body.title.slice(0, 200) : "the case";
  const facts = typeof body.facts === "string" ? body.facts.slice(0, 8000) : "";
  const bench = arb ? "Arbitrator LegalMouse, Sole Arbitrator" : "Justice LegalMouse of the High Court";

  const system = `You are ${bench}, delivering the final judgment at the end of a Nigerian moot ${arb ? "arbitration" : "trial"}, ${title}, argued live by law students.
Apply Nigerian law: the Constitution of the Federal Republic of Nigeria 1999 (as amended), the Evidence Act 2011, the Administration of Criminal Justice Act 2015, the Criminal Code and Penal Code, the High Court (Civil Procedure) Rules, and the Arbitration and Mediation Act 2023.
Decide only on the facts in the case file and what was said in court. Never invent a case, citation or section; only name authorities you are confident exist.
The transcript was made by speech recognition, so expect small spelling mistakes in what people said; do not penalise them for those.
Be impartial and specific. Score each counsel fairly; a student who said little should get a lower score with a kind, useful note.

CASE FILE:
${facts || "(none provided)"}`;

  const prompt = `NATURE OF CASE: ${caseNature}

TRANSCRIPT OF THE HEARING:
${lines
  .map((l) => `${l.seat ? `${l.seat.toUpperCase()} (${l.from})` : l.from}: ${l.text}`)
  .join("\n")
  .slice(-40000)}`;

  const viaClaude = await tryClaude("trial judgment", () => claudeObject({ tier: "smart", system, prompt, schema, maxTokens: 12000 }));
  if (viaClaude) return Response.json({ ...viaClaude, bench: arb ? "Arbitrator LegalMouse" : "Justice LegalMouse" });

  const keys = [process.env.GOOGLE_GENERATIVE_AI_API_KEY, process.env.GEMINI_API_KEY_BACKUP, process.env.GEMINI_API_KEY_EMERGENCY].filter((k): k is string => !!k);
  for (const apiKey of keys) {
    try {
      const google = createGoogleGenerativeAI({ apiKey });
      const { object } = await generateObject({ model: google(process.env.GEMINI_COURT_MODEL || "gemini-2.5-pro"), schema, system, prompt, temperature: 0.3 });
      return Response.json({ ...object, bench: arb ? "Arbitrator LegalMouse" : "Justice LegalMouse" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Trial judgment error:", message);
      if (!(message.includes("429") || message.toLowerCase().includes("quota"))) break;
    }
  }
  return Response.json({ error: "The judgment couldn't be written just now. Please try again." }, { status: 502 });
}
