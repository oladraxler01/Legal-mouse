"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, BellOff, Share, PlusSquare } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { getPushState, turnOffPush, turnOnPush, type PushState } from "@/lib/push";

interface Prefs {
  answers: boolean;
  groups: boolean;
  join_requests: boolean;
  daily: boolean;
  reminder_hour: number;
  skip_if_studied: boolean;
}

const DEFAULTS: Prefs = { answers: true, groups: true, join_requests: true, daily: true, reminder_hour: 19, skip_if_studied: false };

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6 AM to 11 PM
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "AM" : "PM"}`;

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative w-12 h-7 rounded-full shrink-0 transition-colors ${on ? "bg-primary" : "bg-outline-variant/60"}`}
    >
      <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

export default function NotificationSettingsPage() {
  const [state, setState] = useState<PushState | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [prefsReady, setPrefsReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    getPushState().then(setState);
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase.from("notification_prefs").select("*").eq("user_id", user.id).maybeSingle();
      if (error) {
        setPrefsReady(false);
        return;
      }
      setPrefsReady(true);
      if (data) setPrefs({ ...DEFAULTS, ...data });
    })();
  }, []);

  async function update(patch: Partial<Prefs>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("notification_prefs").upsert({ user_id: user.id, ...next, updated_at: new Date().toISOString() });
    if (error) setMessage("Your choice couldn't be saved. Please try again.");
  }

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const s = await turnOnPush();
      setState(s);
      if (s === "denied") setMessage("Notifications are blocked for Legal Mouse in your phone's settings.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Couldn't turn on notifications.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setState(await turnOffPush());
    setBusy(false);
  }

  async function test() {
    setMessage(null);
    const res = await fetch("/api/push/test", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Test sent. It should arrive in a few seconds." : data.error || "The test couldn't be sent.");
  }

  const row = "flex items-center justify-between gap-4 py-4 border-b border-outline-variant/10";
  const sec = "text-xs font-bold uppercase tracking-[0.12em] text-on-surface-variant/70 mt-8 mb-1";

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32 max-w-2xl">
      <Link href="/profile" className="inline-flex items-center gap-2 text-sm text-on-surface-variant/70 hover:text-primary mb-6">
        <ArrowLeft className="w-4 h-4" /> Profile
      </Link>
      <h1 className="font-headline text-3xl font-extrabold mb-1">Notifications</h1>
      <p className="text-on-surface-variant/70 mb-6">Choose what Legal Mouse sends to this phone.</p>

      {/* This device */}
      <div className="bg-surface-container-low border border-outline-variant/10 rounded-2xl p-5">
        {state === null && <p className="text-sm text-on-surface-variant">Checking this phone...</p>}
        {state === "on" && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-semibold"><Bell className="w-5 h-5 text-primary" /> On for this phone</p>
            <div className="flex gap-2">
              <button onClick={test} className="px-4 py-2 rounded-xl text-sm font-bold bg-surface-container border border-outline-variant/20">Send a test</button>
              <button onClick={disable} disabled={busy} className="px-4 py-2 rounded-xl text-sm font-bold text-on-surface-variant">Turn off</button>
            </div>
          </div>
        )}
        {state === "off" && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-semibold"><BellOff className="w-5 h-5 text-on-surface-variant" /> Off for this phone</p>
            <button onClick={enable} disabled={busy} className="px-5 py-2.5 rounded-xl text-sm font-bold bg-primary text-white disabled:opacity-60">
              {busy ? "Turning on..." : "Turn on notifications"}
            </button>
          </div>
        )}
        {state === "denied" && (
          <p className="text-sm">
            Notifications are blocked for Legal Mouse. Allow them in your phone or browser settings, then come back here.
          </p>
        )}
        {state === "needs-install" && (
          <div className="text-sm space-y-2">
            <p className="font-semibold">On iPhone, add Legal Mouse to your home screen first.</p>
            <p className="text-on-surface-variant flex items-center gap-1.5 flex-wrap">
              In Safari tap <Share className="w-4 h-4 inline" /> Share, then <PlusSquare className="w-4 h-4 inline" /> Add to Home Screen.
              Open Legal Mouse from the home screen and come back here.
            </p>
          </div>
        )}
        {state === "unsupported" && <p className="text-sm">This browser can&apos;t show notifications. Try Chrome, or install Legal Mouse on your phone.</p>}
        {state === "not-configured" && <p className="text-sm">Phone notifications are coming soon.</p>}
        {message && <p className="text-sm text-primary mt-3">{message}</p>}
      </div>

      {prefsReady === false ? (
        <p className="mt-8 text-sm text-on-surface-variant">Notification choices will appear here soon.</p>
      ) : (
        <>
          <h2 className={sec}>Community &amp; groups</h2>
          <div className={row}>
            <div><p className="font-semibold">Answers to my questions</p><p className="text-sm text-on-surface-variant/70">And when my answer is chosen as best</p></div>
            <Toggle label="Answers to my questions" on={prefs.answers} onChange={(v) => update({ answers: v })} />
          </div>
          <div className={row}>
            <div><p className="font-semibold">Study group messages</p><p className="text-sm text-on-surface-variant/70">At most one every 30 minutes per group</p></div>
            <Toggle label="Study group messages" on={prefs.groups} onChange={(v) => update({ groups: v })} />
          </div>
          <div className={row}>
            <div><p className="font-semibold">Join requests</p><p className="text-sm text-on-surface-variant/70">For groups I own, and when I&apos;m let in</p></div>
            <Toggle label="Join requests" on={prefs.join_requests} onChange={(v) => update({ join_requests: v })} />
          </div>

          <h2 className={sec}>Study reminders</h2>
          <div className={row}>
            <div><p className="font-semibold">Daily reminder</p><p className="text-sm text-on-surface-variant/70">Continue where you left off</p></div>
            <Toggle label="Daily reminder" on={prefs.daily} onChange={(v) => update({ daily: v })} />
          </div>
          <div className={`${row} ${prefs.daily ? "" : "opacity-50"}`}>
            <p className="font-semibold">Reminder time</p>
            <select
              value={prefs.reminder_hour}
              disabled={!prefs.daily}
              onChange={(e) => update({ reminder_hour: Number(e.target.value) })}
              className="bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2 text-sm font-semibold text-on-surface"
              aria-label="Reminder time"
            >
              {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </select>
          </div>
          <div className={`${row} border-0 ${prefs.daily ? "" : "opacity-50"}`}>
            <p className="font-semibold">Skip days I&apos;ve already studied</p>
            <Toggle label="Skip days I've already studied" on={prefs.skip_if_studied} onChange={(v) => update({ skip_if_studied: v })} />
          </div>
        </>
      )}
    </div>
  );
}
