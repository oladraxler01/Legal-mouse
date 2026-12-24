"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { pad, useLaunch } from "./launch";
import { SIGNUP_HREF } from "@/lib/waitlistMode";

function Tile({ v, label }: { v: number | null; label: string }) {
  const ref = useRef<HTMLElement>(null);
  const text = v === null ? "--" : pad(v);
  useEffect(() => {
    const el = ref.current;
    if (!el || v === null) return;
    el.classList.remove("flip");
    void el.offsetWidth;
    el.classList.add("flip");
  }, [v]);
  return (
    <div className="tile">
      <b ref={ref}>{text}</b>
      <small>{label}</small>
    </div>
  );
}

/** Countdown tiles to launch day. On launch day it turns into a "We're live" button. */
export default function Countdown({ label = true, colons = false }: { label?: boolean; colons?: boolean }) {
  const p = useLaunch();
  if (p?.live) {
    return (
      <Link href={SIGNUP_HREF} className="btn w" style={{ marginTop: 8 }}>
        We&apos;re live. Get started
      </Link>
    );
  }
  const units: [number | null, string][] = [
    [p?.d ?? null, "DAYS"],
    [p?.h ?? null, "HOURS"],
    [p?.m ?? null, "MINS"],
    [p?.s ?? null, "SECS"],
  ];
  return (
    <div>
      {label && <div className="cd-label">DOORS OPEN 1 JANUARY 2027</div>}
      <div className="cd" aria-label="Time until launch">
        {units.map(([v, l], i) => (
          <span key={l} style={{ display: "contents" }}>
            <Tile v={v} label={l} />
            {colons && i < 3 && <b className="colon">:</b>}
          </span>
        ))}
      </div>
    </div>
  );
}
