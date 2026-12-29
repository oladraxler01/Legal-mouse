import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { limitResponse, spendQuota } from "@/lib/pro";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { claudeObject, tryClaude } from "@/lib/claude";

export const maxDuration = 60;

/* Final written judgment for a Moot Court Coach session, based on the whole hearing. */

type HistoryItem = { role: "advocate" | "opponent" | "bench"; text: string };

const point = z.object({
  point: z.string().describe("One clear sentence"),
  quote: z
    .string()
    .optional()
    .describe("The student's own words that show this, copied exactly from the hearing (no quotation marks). Leave out if there is no exact quote."),
});

const schema = z.object({
  outcome: z.string().describe('Short upper-case verdict, e.g. "SUBMISSION UPHELD", "SUBMISSION UPHELD IN PART", "SUBMISSION DISMISSED"'),
  outcomeType: z.enum(["upheld", "partly", "dismissed"]),
  summary: z.string().describe("One sentence explaining the outcome to the student"),
  judgment: z
    .array(z.string())
    .min(1)
    .max(4)
    .describe("The judgment, 1-4 short paragraphs in the voice of the bench: each issue raised, the rule, and the finding. Wrap each finding in **double asterisks**, e.g. **That objection is sustained.**"),
  legalAccuracy: z.number().int().min(0).max(100),
  accuracyNote: z.string().describe("Under 8 words explaining the accuracy score"),
  demeanorScore: z.number().int().min(0).max(100),
  demeanorNote: z.string().describe("Under 8 words explaining the demeanour score"),
  issuesFlagged: z.number().int().min(0),
  issuesNote: z.string().describe('Under 8 words, e.g. "1 leading question, 1 no authority" or "None, well done"'),
  strengths: z.array(point).max(3),
  improvements: z.array(point).max(3),
  authorities: z
    .array(z.object({ name: z.string().describe("Statute and section, or a well-known case"), why: z.string().describe("One sentence on why to study it") }))
    .max(4),
});

export type CoachJudgment = z.infer<typeof schema>;

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const quota = await spendQuota(user.id, "coach_turns");
  if (!quota.ok) return limitResponse("coach", quota);

  const body = await req.json().catch(() => ({}));
  const history: HistoryItem[] = Array.isArray(body.history) ? body.history.filter((h: HistoryItem) => h && typeof h.text === "string").slice(-40) : [];
  const caseNature = ["CRIMINAL", "CIVIL", "HYBRID", "ARBITRATION"].includes(body.caseNature) ? body.caseNature : "CRIMINAL";
  const caseTitle = typeof body.caseTitle === "string" ? body.caseTitle.slice(0, 200) : "the moot case";
  const documents = typeof body.documents === "string" ? body.documents.slice(0, 12000) : "";
  const issues: string[] = Array.isArray(body.issues) ? body.issues.filter((i: unknown) => typeof i === "string").slice(0, 30) : [];

  if (!history.some((h) => h.role === "advocate")) {
    return Response.json({ error: "There's nothing to judge yet. Make at least one submission first." }, { status: 400 });
  }

  const arb = caseNature === "ARBITRATION";
  const bench = arb ? "Arbitrator LegalMouse, Sole Arbitrator" : "Justice LegalMouse of the High Court";

  const system = `You are ${bench}, delivering the final judgment at the end of a Nigerian moot ${arb ? "arbitration" : "court"} exercise in ${caseTitle}. The student argued as counsel; you must judge their performance fairly and teach them.
Apply Nigerian law: the Constitution of the Federal Republic of Nigeria 1999 (as amended), the Evidence Act 2011, the Administration of Criminal Justice Act 2015, the Criminal Code and Penal Code, the High Court (Civil Procedure) Rules, and the Arbitration and Mediation Act 2023.
Never invent a case, citation or section; only list authorities you are confident exist. Rely only on the case file and the hearing; do not invent facts.
Be impartial and specific: decide each issue the student raised, give the rule, and say who had the better argument. Quotes must be the student's exact words from the hearing.
Scoring: legalAccuracy 90-100 correct law with authority, 75-89 sound with gaps, 60-74 arguable but thin, 40-59 significant errors, below 40 fundamentally wrong. demeanorScore covers etiquette, form of address (${arb ? '"the Tribunal"' : '"My Lord"'}), structure and clarity. Base issuesFlagged on real problems in the hearing.

CASE FILE:
${documents || "(none provided)"}`;

  const prompt = `NATURE OF CASE: ${caseNature}
ISSUES FLAGGED DURING THE HEARING: ${issues.length ? issues.join("; ") : "none recorded"}

FULL HEARING:
${history
  .map((h) => `${h.role === "advocate" ? "STUDENT ADVOCATE" : h.role === "bench" ? "BENCH" : "OPPOSING COUNSEL"}: ${h.text}`)
  .join("\n")
  .slice(-20000)}`;

  const keys = [
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_BACKUP,
    process.env.GEMINI_API_KEY_EMERGENCY,
  ].filter((k): k is string => !!k);

  const viaClaude = await tryClaude("judgment", () => claudeObject({ tier: "smart", system, prompt, schema, maxTokens: 12000 }));
  if (viaClaude) return Response.json({ ...viaClaude, bench: arb ? "Arbitrator LegalMouse" : "Justice LegalMouse" });

  let quotaHit = false;
  for (const apiKey of keys) {
    try {
      const google = createGoogleGenerativeAI({ apiKey });
      const { object } = await generateObject({
        model: google(process.env.GEMINI_COURT_MODEL || "gemini-2.5-flash"),
        schema,
        system,
        prompt,
        temperature: 0.3,
      });
      return Response.json({ ...object, bench: arb ? "Arbitrator LegalMouse" : "Justice LegalMouse" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Judgment API error:", message);
      if (message.includes("429") || message.toLowerCase().includes("quota")) {
        quotaHit = true;
        continue;
      }
      break;
    }
  }
  return Response.json(
    { error: quotaHit ? "The court's AI has reached its usage limit. Try again in a minute." : "The judgment couldn't be written just now. Please try again." },
    { status: quotaHit ? 429 : 502 }
  );
}
