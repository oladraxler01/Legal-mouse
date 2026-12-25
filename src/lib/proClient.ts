"use client";

import { useEffect, useState } from "react";

/* Browser side of Legal Mouse Pro: status, usage and the "limit reached" sheet. */

export type ProFeature = "assistant" | "documents" | "coach" | "voice" | "downloads" | "reads";
export type Usage = Record<ProFeature, { used: number; limit: number | null; period: "day" | "week" }>;
export type ProStatus = {
  plans: { monthly: { priceNgn: number }; yearly: { priceNgn: number } };
  limits: Record<ProFeature, { free: number; pro: number | null; period: "day" | "week" }>;
  online: boolean;
  pro: { expires_at: string; plan: string | null; source: string } | null;
  usage: Usage;
};
export type LimitDetail = { feature: ProFeature; error?: string; limit?: number; pro?: boolean };

let cache: ProStatus | null = null;
let inflight: Promise<ProStatus | null> | null = null;
const EVT = "lm-pro-status";

export function refreshPro(): Promise<ProStatus | null> {
  inflight = fetch("/api/pro", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: ProStatus | null) => {
      if (d) {
        cache = d;
        window.dispatchEvent(new CustomEvent(EVT));
      }
      return d;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Pro status and usage, shared by every component on the page. */
export function useProStatus() {
  const [status, setStatus] = useState<ProStatus | null>(cache);
  useEffect(() => {
    const on = () => setStatus(cache);
    window.addEventListener(EVT, on);
    if (!cache && !inflight) void refreshPro();
    return () => window.removeEventListener(EVT, on);
  }, []);
  return status;
}

/** Note one use locally (so the counter moves without waiting for the server). */
export function bumpUsage(feature: ProFeature, amount = 1) {
  if (!cache || cache.pro) return;
  const u = cache.usage[feature];
  cache = { ...cache, usage: { ...cache.usage, [feature]: { ...u, used: u.used + amount } } };
  window.dispatchEvent(new CustomEvent(EVT));
}

/** Opens the "limit reached" sheet. Call it with the body of a 402 reply. */
export function showLimit(detail: LimitDetail) {
  window.dispatchEvent(new CustomEvent<LimitDetail>("lm-limit", { detail }));
  void refreshPro();
}

/** If a fetch reply is the "limit reached" 402, shows the sheet and returns true. */
export function handleLimit(res: Response, body: unknown): boolean {
  const b = body as { limitReached?: boolean; feature?: ProFeature } | null;
  if (res.status === 402 && b?.limitReached && b.feature) {
    showLimit(b as LimitDetail);
    return true;
  }
  return false;
}

export const formatNgn = (n: number) => `₦${n.toLocaleString("en-NG")}`;
export const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
