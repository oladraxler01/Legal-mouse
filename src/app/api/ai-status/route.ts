import { cookies } from "next/headers";
import Anthropic from "@anthropic-ai/sdk";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/adminSession";

export const dynamic = "force-dynamic";

/**
 * Admin-only check: is Claude switched on and answering?
 * Open /api/ai-status while signed in to the admin portal. Never shows the key itself.
 */
export async function GET() {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) {
    return Response.json({ error: "Sign in to the admin portal first, then open this page again." }, { status: 401 });
  }
  const key = process.env.ANTHROPIC_API_KEY || "";
  const report: Record<string, string> = {
    key_found: key ? "yes" : "NO - ANTHROPIC_API_KEY is missing in Vercel (check the name and that Production is ticked, then redeploy)",
    key_looks_right: !key ? "-" : key.startsWith("sk-ant-") && key.trim() === key ? "yes" : "NO - it should start with sk-ant- and have no spaces before or after",
    fast_model: process.env.CLAUDE_FAST_MODEL || "claude-haiku-5-5",
    smart_model: process.env.CLAUDE_SMART_MODEL || "claude-sonnet-5-6",
  };
  // Which Google voice models the Gemini key can use (to pick the best ones).
  const gKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  report.voice_models_in_use = [
    `read-aloud: ${process.env.GEMINI_TTS_MODEL || "gemini-2.5-pro-preview-tts"}`,
    `calls: ${process.env.GEMINI_LIVE_MODEL || "gemini-2.5-flash-native-audio-preview-12-2025"}`,
  ].join(" | ");
  if (gKey) {
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": gKey }, cache: "no-store" });
      const body = (await r.json().catch(() => ({}))) as { models?: { name: string }[] };
      const names = (body.models || []).map((m) => m.name.replace("models/", "")).filter((n) => /tts|audio|live/i.test(n));
      report.google_voice_models_available = names.length ? names.join(", ") : `none listed (status ${r.status})`;
    } catch (err) {
      report.google_voice_models_available = "couldn't check: " + (err instanceof Error ? err.message.slice(0, 120) : "error");
    }
  }
  if (!key) return Response.json(report);
  try {
    const res = await new Anthropic({ maxRetries: 0, timeout: 30_000 }).messages.create({
      model: report.fast_model,
      max_tokens: 50,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: "Reply with the single word: ready" }],
    });
    report.claude_test = "WORKING - Claude answered";
    report.reply = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  } catch (err) {
    report.claude_test = "FAILED";
    report.error = err instanceof Error ? err.message.slice(0, 300) : String(err);
  }
  return Response.json(report);
}
