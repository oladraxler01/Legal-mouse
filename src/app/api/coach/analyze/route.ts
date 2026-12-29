import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { limitResponse, spendQuota } from "@/lib/pro";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { claudeObject, tryClaude } from "@/lib/claude";

export const maxDuration = 45;

/*
 * Moot Court Coach brain: the live coach (while the student speaks), opposing counsel, and the
 * presiding judge or arbitrator. Every turn sees the whole hearing so far, applies Nigerian law,
 * and returns structured output so rulings are consistent and never fail to parse.
 */

type Turn = "USER_ARGUMENT" | "OPPOSING_RESPONSE" | "JUDICIAL_INTERLOCUTORY";
type Nature = "CRIMINAL" | "CIVIL" | "HYBRID" | "ARBITRATION";
type HistoryItem = { role: "advocate" | "opponent" | "bench"; text: string };

const NIGERIAN_LAW = `Apply Nigerian law and procedure. Relevant sources include the Constitution of the Federal Republic of Nigeria 1999 (as amended), the Evidence Act 2011 (e.g. hearsay ss. 37-39 and its exceptions; leading questions ss. 221-223; relevance ss. 1-4; burden and standard of proof ss. 131-139), the Administration of Criminal Justice Act 2015, the Criminal Code and Penal Code, the relevant High Court (Civil Procedure) Rules, and the Arbitration and Mediation Act 2023.
Rules on authorities: never invent a case name, citation or section. Only cite an authority you are confident exists; if unsure, state the principle without a citation. Quote no more than a short phrase from any statute.`;

const SCORING = `Scoring (judge only the advocate's own submissions, on the hearing so far):
- legalAccuracy 0-100: 90-100 correct law applied to the facts with a proper authority; 75-89 sound argument with minor gaps; 60-74 arguable but thin or missing authority; 40-59 significant misstatement of law or procedure; below 40 fundamentally wrong. Do not default to a fixed number.
- demeanorScore 0-100: courtroom etiquette and advocacy (proper forms of address, respectful tone, clear structure, concise). 90+ polished; 70-89 good; 50-69 noticeable lapses; below 50 discourteous or disorganised.`;

const warningSchema = z.object({
  type: z.enum(["error", "warning"]).describe('"error" for a clear breach (e.g. inadmissible hearsay), "warning" for a softer issue'),
  label: z.string().describe("Short upper-case label, e.g. HEARSAY OBJECTION, LEADING QUESTION, NO AUTHORITY CITED, MISSTATEMENT OF LAW, IRRELEVANT, WRONG FORM OF ADDRESS"),
  description: z.string().describe("One or two sentences on what went wrong and how to fix it, citing the rule where useful"),
});

const base = {
  warnings: z.array(warningSchema).max(3).describe("Only real issues in the advocate's latest submission. Empty if there are none."),
  legalAccuracy: z.number().int().min(0).max(100),
  demeanorScore: z.number().int().min(0).max(100),
};

const coachSchema = z.object(base);
const opponentSchema = z.object({
  ...base,
  responseOptions: z
    .array(
      z.object({
        label: z.string().describe("Short name of the objection or counter-argument, e.g. Hearsay Objection"),
        description: z.string().describe("What counsel says, 2-3 spoken sentences addressed to the court, directly answering the advocate"),
      })
    )
    .min(3)
    .max(4),
});
const benchSchema = z.object({
  ...base,
  decision: z.string().describe("The ruling in a few words, e.g. Objection sustained, Objection overruled, Application granted, Counsel may proceed"),
  responseSpeech: z
    .string()
    .describe("The ruling as spoken from the bench, 2-4 sentences: the decision, the reason with the governing rule, and a direction to counsel. Plain spoken English, no lists or symbols."),
});

function persona(turn: Turn, nature: Nature) {
  if (turn === "OPPOSING_RESPONSE") {
    const title =
      nature === "CIVIL" ? "Counsel for the Respondent" : nature === "HYBRID" ? "Counsel for the Defence" : nature === "ARBITRATION" ? "Counsel for the Respondent (Arbitral Proceedings)" : "Counsel for the Defence";
    return {
      title,
      prompt: `You are ${title}, opposing the student advocate in a Nigerian moot ${nature === "ARBITRATION" ? "arbitration" : "court"} exercise. You are sharp, fair and realistic, like experienced Nigerian counsel.
Give 3 or 4 distinct responses the student could face next: genuine objections or counter-arguments that answer exactly what the student just said, grounded in the case file and Nigerian law. Each should be something counsel would actually say on their feet, addressed to ${nature === "ARBITRATION" ? '"the Tribunal"' : '"My Lord"'}.
Also quietly evaluate the student's latest submission for warnings and scores.`,
    };
  }
  if (turn === "JUDICIAL_INTERLOCUTORY") {
    const arb = nature === "ARBITRATION";
    const title = arb ? "Arbitrator LegalMouse" : "Justice LegalMouse";
    return {
      title,
      prompt: arb
        ? `You are ${title}, Sole Arbitrator in a Nigerian moot arbitration. Counsel address you as "the Tribunal" or "Learned Arbitrator", never "My Lord". Apply the Arbitration and Mediation Act 2023: party autonomy, the arbitration agreement, kompetenz-kompetenz and fair hearing.
Rule on the exchange that just happened between the student and opposing counsel. Be impartial: rule for whichever side has the better point in law, and say why. Be decisive, measured and brief, like a real tribunal.`
        : `You are ${title}, presiding judge of a Nigerian High Court in a moot exercise. Counsel address you as "My Lord".
Rule on the exchange that just happened between the student and opposing counsel. Be impartial: rule for whichever side has the better point in law, and say why with the governing rule. Be decisive, measured and brief, like a real Nigerian judge. If counsel used the wrong form of address or poor etiquette, correct them briefly.`,
    };
  }
  return {
    title: "AI Coach",
    prompt: `You are a silent moot court coach watching a Nigerian law student argue. Evaluate only the student's latest submission for real procedural or legal issues (hearsay, leading questions, relevance, missing authority, misstated law, wrong form of address) and score it. Do not invent problems: if the submission is fine, return no warnings.`,
  };
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const quota = await spendQuota(user.id, "coach_turns");
  if (!quota.ok) return limitResponse("coach", quota);

  const body = await req.json().catch(() => ({}));
  const transcript: string = typeof body.transcript === "string" ? body.transcript : "";
  const documents: string = typeof body.documents === "string" ? body.documents : JSON.stringify(body.documents ?? "");
  const courtTurn: Turn = ["USER_ARGUMENT", "OPPOSING_RESPONSE", "JUDICIAL_INTERLOCUTORY"].includes(body.courtTurn) ? body.courtTurn : "USER_ARGUMENT";
  const caseNature: Nature = ["CRIMINAL", "CIVIL", "HYBRID", "ARBITRATION"].includes(body.caseNature) ? body.caseNature : "CRIMINAL";
  const history: HistoryItem[] = Array.isArray(body.history)
    ? body.history.filter((h: HistoryItem) => h && typeof h.text === "string").slice(-14)
    : [];

  const { title, prompt } = persona(courtTurn, caseNature);
  if (!transcript.trim()) {
    return Response.json({ warnings: [], legalAccuracy: null, demeanorScore: null, responseSpeech: "", role: title });
  }

  const hearing = history.length
    ? history
        .map((h) => `${h.role === "advocate" ? "STUDENT ADVOCATE" : h.role === "bench" ? "BENCH" : "OPPOSING COUNSEL"}: ${h.text}`)
        .join("\n")
    : "(This is the first submission.)";

  const system = `${prompt}

${NIGERIAN_LAW}

${SCORING}

Nature of the case: ${caseNature}.
CASE FILE (the only facts you may rely on; do not invent facts or witnesses):
${documents.slice(0, 12000) || "(No case file provided.)"}`;

  const userPrompt = `HEARING SO FAR:
${hearing.slice(-8000)}

LATEST:
${transcript.slice(0, 4000)}`;

  const schema = courtTurn === "OPPOSING_RESPONSE" ? opponentSchema : courtTurn === "JUDICIAL_INTERLOCUTORY" ? benchSchema : coachSchema;

  const keys = [
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_BACKUP,
    process.env.GEMINI_API_KEY_EMERGENCY,
  ].filter((k): k is string => !!k);

  const respond = (object: unknown) => {
    const stamp = Date.now();
    const out = object as z.infer<typeof benchSchema> & Partial<z.infer<typeof opponentSchema>>;
    return Response.json({
      ...out,
      warnings: out.warnings.map((w, i) => ({ ...w, id: `w_${stamp}_${i}`, timestamp: "Just now" })),
      responseOptions: out.responseOptions?.map((o, i) => ({ ...o, id: `o_${stamp}_${i}` })),
      role: title,
    });
  };

  const viaClaude = await tryClaude("court", () => claudeObject({ tier: "fast", system, prompt: userPrompt, schema }));
  if (viaClaude) return respond(viaClaude);

  let quotaHit = false;
  for (const apiKey of keys) {
    try {
      const google = createGoogleGenerativeAI({ apiKey });
      const { object } = await generateObject({
        model: google(process.env.GEMINI_COURT_MODEL || "gemini-2.5-flash"),
        schema,
        system,
        prompt: userPrompt,
        temperature: 0.3,
      });

      return respond(object);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Coach API error:", message);
      if (message.includes("429") || message.toLowerCase().includes("quota")) {
        quotaHit = true;
        continue; // try the next key
      }
      break;
    }
  }

  return Response.json(
    { error: quotaHit ? "The court's AI has reached its usage limit for now. Try again in a minute." : "The court couldn't respond. Please try again." },
    { status: quotaHit ? 429 : 502 }
  );
}
