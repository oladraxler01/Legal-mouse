"use client";

import { Gavel, X } from "lucide-react";

export interface TrialJudgmentData {
  outcome: string;
  winner: string;
  summary: string;
  judgment: string[];
  counsel: { name: string; side: string; score: number; strength: string; improve: string }[];
  authorities: { name: string; why: string }[];
  bench?: string;
}

/** Turns **bold** into <b>. */
function rich(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : part));
}

/** The AI Judge's final judgment, shown to everyone in the courtroom. */
export default function TrialJudgmentCard({ data, onClose }: { data: TrialJudgmentData; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[10040] flex items-end md:items-center justify-center" role="dialog" aria-label="Final judgment">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full md:max-w-2xl bg-surface-container-lowest rounded-t-3xl md:rounded-3xl shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="bg-[#1E1838] text-white p-5 md:rounded-t-3xl rounded-t-3xl">
          <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300 flex items-center gap-2">
            <Gavel className="w-4 h-4" /> Final judgment · {data.bench || "AI Judge"}
          </p>
          <p className="font-headline text-2xl font-bold mt-2">{data.outcome}</p>
          <p className="text-sm text-white/80 mt-1">{data.summary}</p>
        </div>
        <div className="p-5 space-y-5">
          <div className="space-y-3 font-serif text-[15px] leading-relaxed text-on-surface">
            {data.judgment.map((p, i) => (
              <p key={i}>{rich(p)}</p>
            ))}
          </div>
          {!!data.counsel.length && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Counsel scores</p>
              <div className="space-y-2">
                {data.counsel.map((c, i) => (
                  <div key={i} className="rounded-2xl border border-outline-variant/20 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <b className="block text-sm text-on-surface truncate">{c.name}</b>
                        <span className="text-xs text-on-surface-variant">{c.side}</span>
                      </span>
                      <span className={`text-2xl font-extrabold ${c.score >= 70 ? "text-green-700" : c.score >= 50 ? "text-amber-700" : "text-orange-700"}`}>{Math.max(0, Math.min(100, c.score))}</span>
                    </div>
                    <p className="text-xs mt-2 text-on-surface"><b>Did well:</b> {c.strength}</p>
                    <p className="text-xs mt-1 text-on-surface"><b>To improve:</b> {c.improve}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {!!data.authorities.length && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Authorities to study</p>
              <ul className="space-y-1.5 text-sm">
                {data.authorities.slice(0, 4).map((a, i) => (
                  <li key={i}>
                    <b>{a.name}</b> <span className="text-on-surface-variant">· {a.why}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[11px] text-on-surface-variant">Written by AI from what it heard in court. It can make mistakes, so check the authorities yourself.</p>
        </div>
      </div>
    </div>
  );
}
