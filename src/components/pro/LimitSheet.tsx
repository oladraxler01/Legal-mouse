"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Crown, X } from "lucide-react";
import { formatNgn, useProStatus, type LimitDetail } from "@/lib/proClient";

const TITLES: Record<LimitDetail["feature"], (n: number) => string> = {
  assistant: (n) => `You've used today's ${n} free questions`,
  documents: (n) => `You've used today's ${n} free documents`,
  coach: (n) => `You've used this week's ${n} free Coach sessions`,
  voice: (n) => `You've used today's ${Math.round(n / 60)} minutes of calls`,
  downloads: (n) => `You've used this week's ${n} free downloads`,
  reads: (n) => `You've opened ${n} different documents today`,
};

/** The "limit reached" sheet. Opened from anywhere with showLimit(). */
export default function LimitSheet() {
  const [d, setD] = useState<LimitDetail | null>(null);
  const status = useProStatus();

  useEffect(() => {
    const on = (e: Event) => setD((e as CustomEvent<LimitDetail>).detail);
    window.addEventListener("lm-limit", on);
    return () => window.removeEventListener("lm-limit", on);
  }, []);
  if (!d) return null;

  const weekly = d.feature === "coach" || d.feature === "downloads";
  const limit = d.limit ?? status?.usage[d.feature]?.limit ?? 0;
  const from = status ? formatNgn(Math.min(status.plans.monthly.priceNgn, status.plans.yearly.priceNgn)) : "";
  const close = () => setD(null);

  return (
    <div className="fixed inset-0 z-[10050] flex items-end md:items-center justify-center" role="dialog" aria-label="Limit reached">
      <div className="absolute inset-0 bg-black/50" onClick={close} />
      <div className="relative w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-3xl px-6 pt-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:pb-6 text-center shadow-2xl">
        <button onClick={close} aria-label="Close" className="absolute right-4 top-4 p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container cursor-pointer">
          <X className="w-5 h-5" />
        </button>
        <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3">
          <Clock className="w-7 h-7" />
        </div>
        <h2 className="font-headline font-bold text-lg text-on-surface">{TITLES[d.feature](limit)}</h2>
        {d.pro ? (
          <>
            <p className="text-sm text-on-surface-variant mt-2">That&apos;s the most for one day, even on Pro. It resets at midnight.</p>
            <button onClick={close} className="mt-5 w-full h-12 rounded-2xl bg-primary text-on-primary font-bold cursor-pointer">OK</button>
          </>
        ) : (
          <>
            <p className="text-sm text-on-surface-variant mt-2">
              {weekly ? "Your free sessions come back on Monday." : "Your free allowance comes back at midnight."} Go Pro to keep studying now, with no limit.
            </p>
            <Link href="/pro" onClick={close} className="mt-5 flex items-center justify-center gap-2 h-12 rounded-2xl bg-primary text-on-primary font-bold">
              <Crown className="w-5 h-5" /> See Pro{from && ` · from ${from}`}
            </Link>
            <button onClick={close} className="mt-3 text-sm font-semibold text-on-surface-variant cursor-pointer">
              {weekly ? "Wait until Monday" : "Wait until midnight"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
