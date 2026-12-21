"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { getPushState, turnOnPush } from "@/lib/push";

const SEEN_KEY = "lm_push_prompt_seen";
const VISITS_KEY = "lm_visits";

/**
 * Asks once to turn on phone notifications, after the student has used the app a little
 * (second visit, about 40 seconds in). Never on the first open. "Not now" means it won't ask again;
 * they can still turn notifications on in Profile → Notifications.
 */
export default function PushPrompt() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
      if (!sessionStorage.getItem(VISITS_KEY)) {
        sessionStorage.setItem(VISITS_KEY, "1");
        localStorage.setItem(VISITS_KEY, String(Number(localStorage.getItem(VISITS_KEY) || 0) + 1));
      }
      if (Number(localStorage.getItem(VISITS_KEY) || 0) < 2) return;
    } catch {
      return;
    }
    const timer = setTimeout(async () => {
      if ((await getPushState()) === "off") setShow(true);
    }, 40000);
    return () => clearTimeout(timer);
  }, []);

  function close() {
    try {
      localStorage.setItem(SEEN_KEY, String(Date.now()));
    } catch {}
    setShow(false);
  }

  async function turnOn() {
    setBusy(true);
    setError(null);
    try {
      const state = await turnOnPush();
      if (state === "on" || state === "denied") close();
      else setError("Notifications couldn't be turned on on this phone.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't turn on notifications.");
    } finally {
      setBusy(false);
    }
  }

  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[10000] flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="push-title">
      <div className="absolute inset-0 bg-black/60" onClick={close} />
      <div className="relative w-full md:max-w-sm bg-surface-container-low border-t md:border border-outline-variant/20 rounded-t-3xl md:rounded-3xl px-6 pt-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:pb-7 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4">
          <Bell className="w-6 h-6 text-primary" />
        </div>
        <h2 id="push-title" className="font-headline text-2xl font-extrabold text-on-surface mb-2">Don&apos;t miss an answer</h2>
        <p className="text-on-surface-variant text-[15px] mb-4">Let Legal Mouse send you a notification when:</p>
        <ul className="space-y-2.5 mb-5 text-sm font-medium text-on-surface">
          <li className="flex items-center gap-3"><span className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center">💬</span>Someone answers your question</li>
          <li className="flex items-center gap-3"><span className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center">👥</span>Your study group is talking</li>
          <li className="flex items-center gap-3"><span className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center">📚</span>A daily nudge to keep your streak</li>
        </ul>
        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        <button onClick={turnOn} disabled={busy} className="w-full py-4 rounded-2xl bg-primary text-white font-bold disabled:opacity-60">
          {busy ? "Turning on..." : "Turn on notifications"}
        </button>
        <button onClick={close} className="w-full py-3 mt-1 text-sm font-semibold text-on-surface-variant">Not now</button>
      </div>
    </div>
  );
}
