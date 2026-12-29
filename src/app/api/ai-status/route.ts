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
