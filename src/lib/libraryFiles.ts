"use client";

import { useEffect, useRef, useState } from "react";
import { refreshPro, showLimit, type LimitDetail } from "@/lib/proClient";
import { showLocked, type LockedDetail } from "@/lib/coursesClient";

export type FileMode = "view" | "download";

/**
 * Asks the server for a short-lived link to a library file.
 * Returns null when the student has reached a limit (the Go Pro sheet opens) or isn't signed in.
 */
export async function getLibraryFileUrl(url: string, mode: FileMode = "view"): Promise<string | null> {
  try {
    const res = await fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, mode }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 402) {
      showLimit(data as LimitDetail);
      return null;
    }
    if (res.status === 403 && (data as LockedDetail).locked) {
      showLocked(data as LockedDetail);
      return null;
    }
    if (res.status === 401) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
      return null;
    }
    if (!res.ok || !data.url) {
      alert(data.error || "Couldn't open this file. Please try again.");
      return null;
    }
    if (mode === "download") void refreshPro();
    return data.url as string;
  } catch {
    alert("Couldn't open this file. Check your connection and try again.");
    return null;
  }
}

/** Saves a library file (counts toward the weekly download allowance). */
export async function downloadLibraryFile(url: string) {
  const signed = await getLibraryFileUrl(url, "download");
  if (signed) window.location.href = signed;
}

/** Opens a library file full screen in a new tab. */
export async function openLibraryFileInNewTab(url: string) {
  // Open the tab straight away (phones block pop-ups opened after a wait), then point it at the file.
  const tab = window.open("", "_blank");
  const signed = await getLibraryFileUrl(url, "view");
  if (!signed) return tab?.close();
  if (tab) tab.location.href = signed;
  else window.location.href = signed;
}

/** A short-lived link for showing a file inside the app. "blocked" means a limit was reached. */
export function useLibraryFileUrl(url: string | null | undefined, enabled = true, onBlocked?: () => void) {
  const blockedRef = useRef(onBlocked);
  useEffect(() => {
    blockedRef.current = onBlocked;
  });
  // Results are remembered per file, so switching files never shows (or blocks) the wrong one.
  const [result, setResult] = useState<{ for: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!url || !enabled) return;
    let alive = true;
    getLibraryFileUrl(url, "view").then((signed) => {
      if (!alive) return;
      setResult({ for: url, url: signed });
      if (!signed) blockedRef.current?.();
    });
    return () => {
      alive = false;
    };
  }, [url, enabled]);
  const mine = !!url && enabled && result?.for === url ? result : null;
  return { url: mine?.url ?? null, loading: !!url && enabled && !mine, blocked: !!mine && !mine.url };
}
