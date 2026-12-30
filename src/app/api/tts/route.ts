import { ALLOWED_VOICES } from "@/lib/voices";
import { GoogleGenAI } from "@google/genai";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";

export const maxDuration = 30;

/* Natural speech with Gemini text-to-speech.
 * Each speaker in the app gets its own prebuilt Gemini voice. */
const VOICES = {
  mouse: { voice: "Puck", style: "Say this warmly and conversationally, like a friendly study buddy" },
  judge: { voice: "Charon", style: "Say this as a calm, authoritative Nigerian High Court judge, measured and clear" },
  arbitrator: { voice: "Charon", style: "Say this as a calm, courteous arbitrator, measured and clear" },
  counsel: { voice: "Orus", style: "Say this as confident opposing counsel in a courtroom, firm but respectful" },
  narrator: { voice: "Aoede", style: "Say this as a clear, encouraging guide explaining court procedure" },
} as const;

type VoiceRole = keyof typeof VOICES;

const MAX_CHARS = 1200;
const SAMPLE_RATE = 24000; // Gemini TTS returns 16-bit mono PCM at 24 kHz

/** Wraps raw 16-bit PCM in a WAV header so browsers can play it. */
function pcmToWav(pcm: Buffer): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export async function POST(req: Request) {
  if (!(await getSessionUser())) return unauthorizedResponse();

  const { text, role = "mouse", voice } = await req.json().catch(() => ({}));
  if (!text || typeof text !== "string" || !text.trim()) {
    return Response.json({ error: "No text provided." }, { status: 400 });
  }
  const preset = VOICES[(role as VoiceRole) in VOICES ? (role as VoiceRole) : "mouse"];
  const voiceName = typeof voice === "string" && ALLOWED_VOICES.has(voice) ? voice : preset.voice;
  // Best quality first; the faster model is the backup if it's busy or unavailable.
  const models = [...new Set([process.env.GEMINI_TTS_MODEL || "gemini-2.5-pro-preview-tts", "gemini-2.5-flash-preview-tts"])];

  const keys = [process.env.GOOGLE_GENERATIVE_AI_API_KEY, process.env.GEMINI_API_KEY_BACKUP, process.env.GEMINI_API_KEY_EMERGENCY].filter(
    (k): k is string => !!k
  );
  if (!keys.length) return Response.json({ error: "Voice is not configured." }, { status: 503 });

  // Speak exactly the given words; the style note tells the voice how, and must not be read out.
  const prompt = `${preset.style}. Read only the words between the quotation marks, nothing else: "${text.trim().slice(0, MAX_CHARS)}"`;
  let quotaHit = false;

  // Try each configured key in turn, so one key running out doesn't change the voice.
  for (const model of models) for (const apiKey of keys) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
        },
      });

      const data = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data;
      if (!data) continue;

      const wav = pcmToWav(Buffer.from(data, "base64"));
      return new Response(new Uint8Array(wav), {
        headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=86400" },
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("TTS error:", message);
      if (message.includes("429") || message.toLowerCase().includes("quota")) quotaHit = true;
    }
  }
  return Response.json({ error: quotaHit ? "Voice quota reached." : "Voice generation failed." }, { status: quotaHit ? 429 : 500 });
}
