"use client";

import { useState } from "react";
import { Loader2, Play, Square } from "lucide-react";
import { useVoice } from "@/lib/useVoice";
import { PREVIEW_LINE, VOICE_OPTIONS, getVoicePref, setVoicePref, type VoiceSlot } from "@/lib/voices";

const ROLE = { call: "mouse", judge: "judge", counsel: "counsel" } as const;

/** A list of voices for one speaker. Tap play to hear one; tap the row to choose it (saved on this device). */
export function VoiceList({ slot, value, onChange }: { slot: VoiceSlot; value?: string; onChange?: (name: string) => void }) {
  const [picked, setPicked] = useState(() => value || getVoicePref(slot));
  const [playing, setPlaying] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const voice = useVoice();
  const current = value || picked;

  async function preview(name: string) {
    if (playing === name) {
      voice.stop();
      setPlaying(null);
      return;
    }
    setLoading(name);
    setPlaying(name);
    const done = voice.speak(PREVIEW_LINE[slot], ROLE[slot], name);
    setTimeout(() => setLoading((l) => (l === name ? null : l)), 400);
    await done;
    setLoading(null);
    setPlaying((p) => (p === name ? null : p));
  }

  function choose(name: string) {
    setPicked(name);
    setVoicePref(slot, name);
    onChange?.(name);
  }

  return (
    <div className="space-y-2">
      {VOICE_OPTIONS[slot].map((v) => {
        const on = current === v.name;
        return (
          <div
            key={v.name}
            role="radio"
            aria-checked={on}
            tabIndex={0}
            onClick={() => choose(v.name)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && choose(v.name)}
            className={`flex items-center gap-3 rounded-2xl border-[1.5px] px-3 py-2.5 cursor-pointer ${on ? "border-primary bg-primary/5" : "border-outline-variant/20 bg-surface-container-lowest"}`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void preview(v.name);
              }}
              aria-label={playing === v.name ? `Stop ${v.name}` : `Play ${v.name}`}
              className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 cursor-pointer"
            >
              {loading === v.name ? <Loader2 className="w-4 h-4 animate-spin" /> : playing === v.name ? <Square className="w-3.5 h-3.5" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <span className="min-w-0 flex-1">
              <b className="block text-sm text-on-surface">{v.name}</b>
              <span className="block text-xs text-on-surface-variant">{v.note}</span>
            </span>
            <span className={`w-[18px] h-[18px] rounded-full shrink-0 ${on ? "border-[5px] border-primary" : "border-2 border-outline-variant"}`} />
          </div>
        );
      })}
    </div>
  );
}

/** Bottom sheet with one or more voice lists. */
export default function VoicePicker({ title, sub, slots, onClose }: { title: string; sub?: string; slots: { slot: VoiceSlot; label?: string }[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[10040] flex items-end md:items-center justify-center" role="dialog" aria-label={title}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl max-h-[85dvh] overflow-y-auto">
        <p className="font-headline font-bold text-lg text-on-surface">{title}</p>
        <p className="text-xs text-on-surface-variant mb-3">{sub || "Tap play to hear it. You can change it any time."}</p>
        {slots.map((s) => (
          <div key={s.slot} className="mb-3">
            {s.label && <p className="text-[11px] font-extrabold uppercase tracking-wider text-on-surface-variant mt-2 mb-1.5">{s.label}</p>}
            <VoiceList slot={s.slot} />
          </div>
        ))}
        <button onClick={onClose} className="w-full mt-1 py-3 rounded-2xl bg-primary text-on-primary font-bold text-sm cursor-pointer">
          Done
        </button>
      </div>
    </div>
  );
}
