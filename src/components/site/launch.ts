"use client";

import { useEffect, useState } from "react";

/** Launch: 1 January 2027, midnight in Nigeria (WAT = UTC+1). */
export const LAUNCH_AT = Date.UTC(2026, 11, 31, 23, 0, 0);

export type LaunchParts = { d: number; h: number; m: number; s: number; live: boolean };

function parts(now: number): LaunchParts {
  const left = Math.max(0, Math.floor((LAUNCH_AT - now) / 1000));
  return { d: Math.floor(left / 86400), h: Math.floor((left % 86400) / 3600), m: Math.floor((left % 3600) / 60), s: left % 60, live: left === 0 };
}

/** Ticks every second. Returns null until mounted, so server and browser HTML match. */
export function useLaunch(): LaunchParts | null {
  const [p, setP] = useState<LaunchParts | null>(null);
  useEffect(() => {
    const tick = () => setP(parts(Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return p;
}

export const pad = (n: number) => String(n).padStart(2, "0");
