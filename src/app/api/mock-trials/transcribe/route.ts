import { GoogleGenAI } from "@google/genai";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";

export const runtime = "nodejs";
export const maxDuration = 30;

/* Turns a few seconds of one person's courtroom speech into text, for the AI Judge's transcript. */

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/aac"];

export async function POST(req: Request) {
  if (!(await getSessionUser())) return unauthorizedResponse();
  const form = await req.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof Blob) || !file.size) return Response.json({ error: "No audio." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Too long." }, { status: 413 });
  const type = (file.type || "audio/webm").split(";")[0].toLowerCase();
  const mimeType = TYPES.includes(type) ? type : "audio/webm";
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");

  const keys = [process.env.GOOGLE_GENERATIVE_AI_API_KEY, process.env.GEMINI_API_KEY_BACKUP, process.env.GEMINI_API_KEY_EMERGENCY].filter((k): k is string => !!k);
  if (!keys.length) return Response.json({ error: "Not set up." }, { status: 503 });

  for (const apiKey of keys) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({
        model: process.env.GEMINI_TRANSCRIBE_MODEL || "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType, data } },
              {
                text:
                  "This is a law student speaking in a Nigerian moot court. Write down exactly what they say, in English, with normal punctuation. " +
                  "Keep legal terms, case names and section numbers as spoken. If nobody speaks, or it is only noise, reply with nothing at all.",
              },
            ],
          },
        ],
        config: { temperature: 0, thinkingConfig: { thinkingBudget: 0 } },
      });
      const text = (res.text || "").trim();
      return Response.json({ text: text.length < 2 ? "" : text.slice(0, 2000) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("Court transcription failed:", msg);
      if (!(msg.includes("429") || msg.toLowerCase().includes("quota"))) break;
    }
  }
  return Response.json({ error: "Couldn't transcribe." }, { status: 502 });
}
