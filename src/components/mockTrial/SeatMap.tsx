"use client";

import { Bot, Check, Gavel, Lock, Users } from "lucide-react";
import { groupTitles, seatsFor, type SeatDef, type SeatGroup, type TrialCaseType, type TrialSeatRow } from "@/lib/mockTrial";

interface SeatMapProps {
  caseType: TrialCaseType;
  seats: TrialSeatRow[];
  audienceCount: number;
  mySeat: string | null;
  aiJudge?: boolean;
  /** When set, free seats are clickable. */
  onPick?: (seatKey: string) => void;
  /** Counsel/witness/officer seats closed (joining window over). Audience stays open. */
  seatsClosed?: boolean;
  busySeat?: string | null;
}

export default function SeatMap({ caseType, seats, audienceCount, mySeat, aiJudge, onPick, seatsClosed, busySeat }: SeatMapProps) {
  const defs = seatsFor(caseType);
  const titles = groupTitles(caseType);
  const byKey = new Map(seats.map((s) => [s.seat, s]));
  const group = (g: SeatGroup) => defs.filter((d) => d.group === g);

  const Seat = ({ def, compact }: { def: SeatDef; compact?: boolean }) => {
    const taken = byKey.get(def.key);
    const mine = mySeat === def.key;
    const isAi = def.key === "judge" && aiJudge && !taken;
    const free = !taken && !isAi;
    const clickable = !!onPick && free && !seatsClosed && busySeat !== def.key;
    return (
      <button
        type="button"
        disabled={!clickable}
        onClick={() => clickable && onPick!(def.key)}
        aria-label={`${def.label}: ${mine ? "your seat" : taken ? `taken by ${taken.name}` : isAi ? "AI judge" : "available"}`}
        className={`relative w-full text-left rounded-xl border transition-all ${compact ? "p-2.5" : "p-3.5"} ${
          mine
            ? "border-primary bg-primary/15 ring-2 ring-primary"
            : taken || isAi
            ? "border-outline-variant/20 bg-surface-container"
            : clickable
            ? "border-dashed border-primary/40 bg-surface-container-lowest hover:bg-primary/5 hover:border-primary cursor-pointer"
            : "border-dashed border-outline-variant/30 bg-surface-container-lowest opacity-60"
        }`}
      >
        <span className={`block font-bold ${compact ? "text-[11px]" : "text-xs"} uppercase tracking-wide ${mine ? "text-primary" : "text-on-surface-variant"}`}>
          {compact ? def.short : def.label}
        </span>
        <span className={`flex items-center gap-1.5 ${compact ? "text-xs" : "text-sm"} font-semibold mt-0.5 truncate ${taken || isAi ? "text-on-surface" : "text-on-surface-variant/70"}`}>
          {isAi ? (
            <>
              <Bot className="w-3.5 h-3.5 text-primary shrink-0" /> AI Judge
            </>
          ) : taken ? (
            <>
              {mine && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
              <span className="truncate">{mine ? `You (${taken.name})` : taken.name}</span>
            </>
          ) : seatsClosed ? (
            <>
              <Lock className="w-3 h-3 shrink-0" /> Closed
            </>
          ) : busySeat === def.key ? (
            "Taking seat…"
          ) : (
            "Available"
          )}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Bench */}
      <section>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-2 text-center">{titles.bench}</p>
        <div className="max-w-xs mx-auto">
          {group("bench").map((d) => (
            <Seat key={d.key} def={d} />
          ))}
        </div>
        <div className="flex justify-center mt-2 text-on-surface-variant/40">
          <Gavel className="w-4 h-4" />
        </div>
      </section>

      {/* Counsel, facing each other */}
      <section className="grid grid-cols-2 gap-4">
        {(["prosecution", "defence"] as const).map((g) => (
          <div key={g}>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-2">{titles[g]}</p>
            <div className="space-y-2">
              {group(g).map((d) => (
                <Seat key={d.key} def={d} />
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Officers */}
      <section>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-2">{titles.officers}</p>
        <div className="grid grid-cols-2 gap-4">
          {group("officers").map((d) => (
            <Seat key={d.key} def={d} />
          ))}
        </div>
      </section>

      {/* Witnesses */}
      <section className="grid md:grid-cols-2 gap-4">
        {(["prosecution_witnesses", "defence_witnesses"] as const).map((g) => (
          <div key={g}>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-2">{titles[g]}</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-2 lg:grid-cols-5 gap-2">
              {group(g).map((d) => (
                <Seat key={d.key} def={d} compact />
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Audience */}
      <section className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-4 flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm">
          <Users className="w-4 h-4 text-primary" />
          <b>Audience gallery</b> · {audienceCount} watching
          {mySeat === "audience" && <span className="text-primary font-bold">· including you</span>}
        </span>
        {onPick && mySeat !== "audience" && (
          <button
            type="button"
            onClick={() => onPick("audience")}
            disabled={busySeat === "audience"}
            className="px-4 py-2 rounded-lg bg-surface-container-high text-sm font-bold hover:bg-primary/10 hover:text-primary disabled:opacity-50"
          >
            {busySeat === "audience" ? "Joining…" : "Join as audience"}
          </button>
        )}
      </section>
    </div>
  );
}
