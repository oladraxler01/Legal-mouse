"use client";

import { RULE_PRESETS, type RulePreset } from "@/lib/rulePresets";

/** "Add a ready-made rule set" dropdown: appends a published rule set to the faculty rules. */
export default function PresetPicker({ onPick, className = "" }: { onPick: (p: RulePreset) => void; className?: string }) {
  return (
    <select
      value=""
      onChange={(e) => {
        const p = RULE_PRESETS.find((x) => x.id === e.target.value);
        if (p) onPick(p);
      }}
      className={`mt-2 w-full rounded-xl bg-surface-container-low border border-outline-variant/30 px-3 py-2.5 text-sm text-on-surface outline-none focus:border-primary/60 ${className}`}
      aria-label="Add a ready-made rule set"
    >
      <option value="">+ Add a ready-made rule set…</option>
      {RULE_PRESETS.map((p) => (
        <option key={p.id} value={p.id}>
          {p.label}
        </option>
      ))}
    </select>
  );
}

export const appendRules = (current: string, p: RulePreset) => (current.includes(p.text.split("\n")[0]) ? current : (current.trim() ? current.trim() + "\n\n" : "") + p.text);
