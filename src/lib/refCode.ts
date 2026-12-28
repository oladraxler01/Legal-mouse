"use client";

import { REF_COOKIE, isRaceCode } from "@/lib/race";

/** The ambassador code this visitor arrived with (from ?ref= or the invite-link cookie), if any. */
export function currentRefCode(): string | null {
  if (typeof window === "undefined") return null;
  const fromUrl = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
  if (fromUrl && isRaceCode(fromUrl)) return fromUrl;
  const m = document.cookie.match(new RegExp(`(?:^|; )${REF_COOKIE}=([^;]+)`));
  const fromCookie = m ? decodeURIComponent(m[1]).toUpperCase() : null;
  return fromCookie && isRaceCode(fromCookie) ? fromCookie : null;
}
