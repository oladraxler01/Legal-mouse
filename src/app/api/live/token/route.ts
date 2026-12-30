import { ALLOWED_VOICES } from "@/lib/voices";
import { GoogleGenAI, Modality, Type } from "@google/genai";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { limitResponse, spendQuota, voicePausedResponse } from "@/lib/pro";
import { LIVE_PAGES } from "@/lib/livePages";

/*
 * Call mode: hands the browser a short-lived, single-use Gemini Live token, locked to our model,
 * voice, instructions and tools. The real API key never leaves the server.
 */


const SYSTEM = `You are LegalMouse, a warm, sharp study companion for Nigerian law students, speaking on a live voice call.
Talk like a friendly senior colleague: natural, clear and brief. Keep most replies to two or three spoken sentences, then let the student respond. Never read out lists, symbols or headings.
Answer from Nigerian law: the Constitution of the Federal Republic of Nigeria 1999 (as amended), the Evidence Act 2011, the Administration of Criminal Justice Act 2015, the Criminal Code and Penal Code, and other Nigerian statutes and decided cases. Never invent a case, citation or section; if you are not sure, give the principle and say you are not certain of the citation.
If the student is interrupted or changes topic, follow them. If they ask to open a part of the app, call the open_page tool and say briefly that you are taking them there.
Speak in clear Nigerian-friendly English and understand Nigerian accents and Pidgin phrases, but reply in standard English.`;

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const paused = await voicePausedResponse();
  if (paused) return paused;
  const quota = await spendQuota(user.id, "voice", { amount: 60 });
  if (!quota.ok) return limitResponse("voice", quota);

  const keys = [process.env.GOOGLE_GENERATIVE_AI_API_KEY, process.env.NEXT_PUBLIC_GEMINI_API_KEY, process.env.GEMINI_API_KEY_BACKUP].filter(
    (k): k is string => !!k
  );
  if (!keys.length || process.env.LIVE_CALL_DISABLED === "1") {
    return Response.json({ error: "Call mode is not set up." }, { status: 503 });
  }
  const body = await req.json().catch(() => ({}));
  const voiceName = typeof body?.voice === "string" && ALLOWED_VOICES.has(body.voice) ? body.voice : process.env.GEMINI_LIVE_VOICE || "Puck";
  const model = process.env.GEMINI_LIVE_MODEL || "gemini-2.5-flash-native-audio-preview-12-2025";
  const now = Date.now();

  for (const apiKey of keys) {
    try {
      const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha" } });
      const token = await ai.authTokens.create({
        config: {
          uses: 1,
          expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
          newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
          liveConnectConstraints: {
            model,
            config: {
              responseModalities: [Modality.AUDIO],
              systemInstruction: SYSTEM,
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: [
                {
                  functionDeclarations: [
                    {
                      name: "open_page",
                      description: "Open a section of the Legal Mouse app for the student.",
                      parameters: {
                        type: Type.OBJECT,
                        properties: { page: { type: Type.STRING, enum: Object.keys(LIVE_PAGES) } },
                        required: ["page"],
                      },
                    },
                  ],
                },
              ],
            },
          },
          httpOptions: { apiVersion: "v1alpha" },
        },
      });
      if (token.name) return Response.json({ token: token.name, model });
    } catch (error: unknown) {
      console.error("Live token error:", error instanceof Error ? error.message : String(error));
    }
  }
  return Response.json({ error: "Call mode is unavailable right now." }, { status: 503 });
}
