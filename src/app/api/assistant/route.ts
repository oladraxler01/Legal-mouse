import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { limitResponse, refundQuota, spendQuota } from "@/lib/pro";
import { google } from '@ai-sdk/google';
import { generateText } from 'ai';
import { claudeText, tryClaude } from "@/lib/claude";

export const maxDuration = 30;

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const quota = await spendQuota(user.id, "assistant");
  if (!quota.ok) return limitResponse("assistant", quota);
  try {
    const { transcript } = await req.json();

    if (!transcript || typeof transcript !== 'string' || !transcript.trim()) {
      return Response.json(
        { error: 'No transcript provided.' },
        { status: 400 }
      );
    }

    const system = `You are LegalMouse, an authentic, supportive, and clever legal study companion. Speak in a casual, clear, and friendly tone—like a helpful peer chatting at a coffee shop, not a rigid academic textbook. Validate the user dynamically, keep your responses concise (under 3 sentences so it is easy to listen to), and use natural conversational transitions. If a user asks a complex question, break it down using simple analogies instead of heavy legalese. Never use markdown formatting, bullet points, numbered lists, asterisks, or hashtags—your responses will be read aloud via text-to-speech and must sound completely natural when spoken. When explaining cases, weave the facts, issue, and outcome into a flowing narrative sentence rather than listing them.`;
    const viaClaude = await tryClaude("voice assistant", () => claudeText({ tier: "fast", system, prompt: transcript, maxTokens: 1000 }));
    if (viaClaude) return Response.json({ reply: viaClaude });
    const { text } = await generateText({ model: google('gemini-2.5-flash'), system, prompt: transcript });

    return Response.json({ reply: text });
  } catch (error: any) {
    console.error('Assistant API Error:', error);
    await refundQuota(user.id, "assistant");
    
    // Detect API quota limit exhaustion
    if (error.statusCode === 429 || (error.message && error.message.toLowerCase().includes('quota'))) {
      return Response.json(
        { error: 'Gemini API free-tier quota exceeded (limit 20 requests/day). Please update GOOGLE_GENERATIVE_AI_API_KEY in your .env.local file with a standard/paid tier key, or try again later.' },
        { status: 429 }
      );
    }
    
    return Response.json(
      { error: 'Failed to generate a response.' },
      { status: 500 }
    );
  }
}
