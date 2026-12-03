"use client";

import { SEVERITY, type Severity } from "@/lib/supervisor";

export const card = "rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5";
export const input = "w-full rounded-xl bg-surface border border-outline-variant/30 px-4 py-3 text-on-surface outline-none focus:border-primary/60 text-sm";
export const btn = "inline-flex items-center gap-2 bg-primary text-on-primary px-5 py-3 rounded-xl font-bold text-sm disabled:opacity-50";
export const btnGhost = "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high font-bold text-sm disabled:opacity-50";

export function SeverityBadge({ s }: { s: Severity }) {
  const v = SEVERITY[s];
  return <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wider ${v.tone}`}><i className={`w-1.5 h-1.5 rounded-full ${v.dot}`} />{v.label}</span>;
}

export function SeverityCounts({ counts }: { counts: Record<Severity, number> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {(Object.keys(SEVERITY) as Severity[]).map((s) => (
        <span key={s} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${SEVERITY[s].tone}`}>
          {counts[s]} {SEVERITY[s].label}
        </span>
      ))}
    </div>
  );
}

export function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-headline text-2xl font-bold">{title}</h2>
      {sub && <p className="text-sm text-on-surface-variant mt-1">{sub}</p>}
    </div>
  );
}
