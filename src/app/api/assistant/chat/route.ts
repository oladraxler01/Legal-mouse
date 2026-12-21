import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";

export const maxDuration = 45;

const replySchema = z.object({
  reply: z.string().describe("Your answer to the student's latest message. Markdown is allowed: short paragraphs, **bold** for key terms, and lists only where they genuinely help."),
  title: z.string().describe("A short 3-6 word title for this whole conversation, e.g. 'Duty of care in Nigeria'."),
  recalled: z.string().describe("If you used one of the student's earlier conversations to answer, its exact title. Otherwise an empty string."),
});

const SYSTEM = `You are LegalMouse, a study companion for Nigerian law students (LL.B. and Nigerian Law School).

How you answer:
- Ground answers in Nigerian law first: the 1999 Constitution (as amended), Nigerian statutes (e.g. Evidence Act 2011, Criminal Code, Penal Code, Land Use Act, CAMA 2020, ACJA 2015) and decisions of the Supreme Court and Court of Appeal. Use English cases where Nigerian courts follow them, and say so.
- Never invent a case, citation, section number or year. If you are not sure of a citation, say so plainly and suggest how to check it.
- Be clear and friendly, like a strong senior student. Explain hard ideas simply, then give the legal terms.
- Keep answers focused. A quick question gets a short answer; a problem question gets a structured one (issue, rule, application, conclusion).
- You are an educational tool, not a lawyer. For a real legal problem, suggest speaking to a lawyer.

Memory: you may be given titles and short extracts of the student's earlier conversations. Use them only when the student refers back ("continue", "like we discussed", "where we stopped") or when they clearly help. Do not mention them otherwise.`;

type InMessage = { role: "user" | "assistant"; text: string };
type Memory = { title: string; extract: string };

export async function POST(req: Request) {
  if (!(await getSessionUser())) return unauthorizedResponse();

  let body: { messages?: InMessage[]; memory?: Memory[] };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }

  const messages = (body.messages || [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.text.slice(0, 6000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return Response.json({ error: "No question provided." }, { status: 400 });
  }

  const memory = (body.memory || [])
    .filter((m) => m && typeof m.title === "string" && typeof m.extract === "string")
    .slice(0, 8)
    .map((m) => `• "${m.title.slice(0, 80)}": ${m.extract.slice(0, 600)}`)
    .join("\n");
  const system = memory ? `${SYSTEM}\n\nThe student's earlier conversations:\n${memory}` : SYSTEM;

  const keys = [
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_BACKUP,
    process.env.GEMINI_API_KEY_EMERGENCY,
  ].filter((k): k is string => !!k);

  let quotaHit = false;
  for (const apiKey of keys) {
    try {
      const google = createGoogleGenerativeAI({ apiKey });
      const { object } = await generateObject({
        model: google(process.env.GEMINI_ASSISTANT_MODEL || "gemini-2.5-flash"),
        schema: replySchema,
        system,
        messages,
        temperature: 0.4,
      });
      return Response.json(object);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Assistant chat error:", message);
      if (message.includes("429") || message.toLowerCase().includes("quota")) {
        quotaHit = true;
        continue;
      }
      break;
    }
  }

  return Response.json(
    { error: quotaHit ? "LegalMouse has reached its usage limit for now. Try again in a minute." : "LegalMouse couldn't answer just now. Please try again." },
    { status: quotaHit ? 429 : 502 }
  );
}
