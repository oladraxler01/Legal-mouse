import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

/**
 * Claude for Legal Mouse's text AI (judge, coach, supervisor, assistant).
 * "smart" = Claude Sonnet 5.6, used for final judgments.
 * "fast"  = Claude Haiku 5.5, used for everything else (cheap).
 * Set ANTHROPIC_API_KEY in Vercel to turn it on. Without it, callers fall back to Gemini.
 * Models can be changed with CLAUDE_SMART_MODEL / CLAUDE_FAST_MODEL.
 */
export type ClaudeTier = "smart" | "fast";

const MODEL: Record<ClaudeTier, () => string> = {
  smart: () => process.env.CLAUDE_SMART_MODEL || "claude-sonnet-5-6",
  fast: () => process.env.CLAUDE_FAST_MODEL || "claude-haiku-5-5",
};

let client: Anthropic | null = null;
export const claudeConfigured = () => !!process.env.ANTHROPIC_API_KEY;
function getClient() {
  if (!client) client = new Anthropic({ maxRetries: 1, timeout: 90_000 });
  return client;
}

type Ask = { tier: ClaudeTier; system: string; prompt: string; maxTokens?: number; effort?: "low" | "medium" | "high" };

/** Structured answer that matches the zod schema. Throws on any failure so the caller can fall back. */
export async function claudeObject<S extends z.ZodType>(ask: Ask & { schema: S }): Promise<z.infer<S>> {
  const res = await getClient().messages.parse({
    model: MODEL[ask.tier](),
    max_tokens: ask.maxTokens ?? 8000,
    system: ask.system,
    messages: [{ role: "user", content: ask.prompt }],
    output_config: { effort: ask.effort ?? (ask.tier === "smart" ? "medium" : "low"), format: zodOutputFormat(ask.schema) },
  });
  if (res.stop_reason !== "end_turn" || res.parsed_output == null) throw new Error(`Claude gave no usable answer (${res.stop_reason})`);
  return res.parsed_output as z.infer<S>;
}

/** Plain text answer. Throws on any failure so the caller can fall back. */
export async function claudeText(ask: Ask): Promise<string> {
  const res = await getClient().messages.create({
    model: MODEL[ask.tier](),
    max_tokens: ask.maxTokens ?? 8000,
    system: ask.system,
    messages: [{ role: "user", content: ask.prompt }],
    output_config: { effort: ask.effort ?? (ask.tier === "smart" ? "medium" : "low") },
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined this request");
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  if (!text) throw new Error(`Claude gave no text (${res.stop_reason})`);
  return text;
}

/** Try Claude first; if it isn't set up or fails, return null so the caller uses Gemini. */
export async function tryClaude<T>(label: string, run: () => Promise<T>): Promise<T | null> {
  if (!claudeConfigured()) return null;
  try {
    return await run();
  } catch (err) {
    console.error(`Claude ${label} failed, using Gemini:`, err instanceof Error ? err.message : String(err));
    return null;
  }
}
