"use client";

import { useState } from "react";
import { Loader2, RefreshCw, ScanLine } from "lucide-react";
import type { AiCheck } from "@/lib/supervisor";
import { btn, btnGhost, card } from "./ui";

const LEVEL = {
  low: { label: "Low: reads like your own writing", text: "text-green-700", chip: "bg-green-500/10 text-green-700" },
  medium: { label: "Medium: some paragraphs to rework", text: "text-amber-700", chip: "bg-amber-500/10 text-amber-700" },
  high: { label: "High: likely to be flagged", text: "text-orange-700", chip: "bg-orange-500/10 text-orange-700" },
} as const;

/** AI writing check for one reviewed chapter: an estimate, the paragraphs to rewrite, and what to change. */
export default function AiCheckCard({
  submissionId,
  check,
  canRun,
  fileLabel,
  onDone,
  onJump,
}: {
  submissionId: string;
  check?: AiCheck;
  canRun: boolean;
  fileLabel: string;
  onDone: () => void;
  onJump: (paragraph: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/supervisor/ai-check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ submissionId }) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res || !res.ok) return setErr(body.error || "The check failed. Please try again.");
    onDone();
  }

  const title = (
    <p className="font-headline font-bold text-on-surface flex items-center gap-2">
      <ScanLine className="w-5 h-5 text-primary" /> AI writing check
    </p>
  );

  if (!check) {
    if (!canRun) return null;
    return (
      <div className={card}>
        {title}
        <p className="text-sm text-on-surface-variant mt-1">See which paragraphs read like AI writing and what to change before you submit to your lecturer.</p>
        <button onClick={run} disabled={busy} className={`${btn} mt-3`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />} {busy ? "Checking…" : "Run the AI writing check"}
        </button>
        {err && <p className="text-sm text-red-600 mt-2">{err}</p>}
      </div>
    );
  }

  const lv = LEVEL[check.level];
  const flaggedNums = check.flagged.map((f) => f.paragraph).sort((a, b) => a - b);
  return (
    <div className="space-y-4">
      <div className={card}>
        {title}
        <p className="text-xs text-on-surface-variant">
          {fileLabel} · {check.paragraphs} paragraphs
        </p>
        <div className="flex flex-wrap items-end gap-3 mt-3">
          <span className={`text-5xl font-extrabold leading-none ${lv.text}`}>{check.score}%</span>
          <span className={`text-xs font-bold rounded-full px-3 py-1 mb-1 ${lv.chip}`}>{lv.label}</span>
        </div>
        <div className="relative h-2.5 rounded-full mt-3 bg-[linear-gradient(90deg,#22a559_0_30%,#f2b705_30%_60%,#e2572b_60%_100%)]">
          <span className="absolute -top-1 w-1 h-4.5 rounded bg-on-surface" style={{ left: `calc(${check.score}% - 2px)` }} />
        </div>
        <div className="flex justify-between text-[10px] font-bold text-on-surface-variant mt-1">
          <span>Low</span>
          <span>Medium</span>
          <span>High</span>
        </div>
        <p className="text-sm mt-3">
          {check.flagged.length
            ? `${check.flagged.length} of ${check.paragraphs} paragraphs read like AI writing. Rewrite them in your own words before you submit.`
            : "No paragraph stood out as AI writing."}
          {check.summary && <span className="text-on-surface-variant"> {check.summary}</span>}
        </p>
        <p className="text-xs text-on-surface-variant bg-surface-container rounded-xl px-3 py-2.5 mt-3">
          <b className="text-on-surface">This is an estimate, not proof.</b>{" "}No tool can say for certain that text was written by AI, and your school&apos;s checker may give a different number.
        </p>
      </div>

      {!!check.flagged.length && (
        <div className={card}>
          <p className="font-headline font-bold text-on-surface mb-1">Paragraphs to rewrite</p>
          {check.flagged.map((f, n) => (
            <div key={n} className={`border-l-4 pl-3 py-1 my-3 ${f.level === "high" ? "border-orange-500" : "border-amber-400"}`}>
              <button onClick={() => onJump(f.paragraph)} className={`text-[11px] font-extrabold uppercase tracking-wider cursor-pointer ${f.level === "high" ? "text-orange-700" : "text-amber-700"}`}>
                Paragraph {f.paragraph} · {f.level}
              </button>
              {f.quote && <p className="font-serif italic text-sm text-on-surface my-1">&ldquo;{f.quote}&rdquo;</p>}
              {f.why && <p className="text-xs text-on-surface-variant">{f.why}</p>}
              {f.fix && (
                <div className="text-sm bg-green-500/10 text-green-800 dark:text-green-300 rounded-xl px-3 py-2 mt-2">
                  <b className="block text-[10px] uppercase tracking-wider">What to change</b>
                  {f.fix}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className={card}>
        <p className="font-headline font-bold text-on-surface mb-1">Before you submit</p>
        <ul className="space-y-2 text-sm">
          {flaggedNums.length > 0 && (
            <li className="flex gap-2">
              <span className="w-4 h-4 mt-0.5 rounded border-2 border-outline-variant shrink-0" /> Rewrite paragraph{flaggedNums.length > 1 ? "s" : ""} {flaggedNums.join(", ")} in your own words
            </li>
          )}
          {check.checklist.map((c, n) => (
            <li key={n} className="flex gap-2">
              <span className="w-4 h-4 mt-0.5 rounded border-2 border-outline-variant shrink-0" /> {c}
            </li>
          ))}
        </ul>
        {canRun && (
          <button onClick={run} disabled={busy} className={`${btnGhost} mt-3`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} {busy ? "Checking…" : "Run the check again"}
          </button>
        )}
        {err && <p className="text-sm text-red-600 mt-2">{err}</p>}
        <p className="text-[11px] text-on-surface-variant mt-2">Checked {new Date(check.checked_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}. After you edit, submit a new version, then run the check on it.</p>
      </div>
    </div>
  );
}
