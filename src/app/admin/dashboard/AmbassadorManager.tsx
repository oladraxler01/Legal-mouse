"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Plus, Trash2, X } from "lucide-react";
import {
  approveAmbassadorAction, closePassAction, createPassAction, listAmbassadorsAction, removeAmbassadorAction,
  type AmbassadorRow, type PassWithCount,
} from "@/app/actions/ambassadors";

const endOf = (p: { expires_at: string; closed_at: string | null }) => {
  const end = Date.parse(p.expires_at);
  return p.closed_at ? Math.min(end, Date.parse(p.closed_at)) : end;
};

function left(ms: number) {
  if (ms <= 0) return "ended";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function ago(ms: number) {
  const d = Math.floor(ms / 86_400_000);
  if (d >= 1) return d === 1 ? "1 day ago" : `${d} days ago`;
  const h = Math.floor(ms / 3600_000);
  return h >= 1 ? `${h}h ago` : "just now";
}

const initials = (n: string, e: string) =>
  (n.trim() ? n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("") : e[0] || "?").toUpperCase();

/** Admin: 24-hour sign-up links for ambassadors who are testing the app, and who signed up. */
export default function AmbassadorManager() {
  const [passes, setPasses] = useState<PassWithCount[] | null>(null);
  const [people, setPeople] = useState<AmbassadorRow[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [uses, setUses] = useState("1");
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  async function reload() {
    const r = await listAmbassadorsAction();
    setPasses(r.passes);
    setPeople(r.people);
    setErr(r.error || null);
  }

  useEffect(() => {
    listAmbassadorsAction().then((r) => {
      setPasses(r.passes);
      setPeople(r.people);
      setErr(r.error || null);
    });
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const linkFor = (token: string) => `${window.location.origin}/ambassador/${token}`;

  async function copy(token: string) {
    await navigator.clipboard.writeText(linkFor(token));
    setCopied(token);
    setTimeout(() => setCopied((c) => (c === token ? null : c)), 2000);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy("create");
    const r = await createPassAction(label, Number(uses));
    if (r.error) setErr(r.error);
    else {
      setLabel("");
      setUses("1");
      await reload();
      if (r.token) copy(r.token).catch(() => {});
    }
    setBusy(null);
  }

  async function run(key: string, fn: () => Promise<{ error?: string }>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(key);
    const r = await fn();
    if (r.error) setErr(r.error);
    await reload();
    setBusy(null);
  }

  const passById = new Map((passes ?? []).map((p) => [p.id, p]));
  const card = "bg-surface-container-low border border-outline-variant/15 rounded-3xl p-6 md:p-7";
  const pill = "inline-flex items-center gap-1 text-[11px] font-bold rounded-full px-2.5 py-1";

  return (
    <div className="grid lg:grid-cols-2 gap-6 items-start">
      <section className={card}>
        <h2 className="font-headline text-xl font-extrabold text-on-surface">Ambassador passes</h2>
        <p className="text-sm text-on-surface-variant mt-1">Make a sign-up link for testers. It closes 24 hours after you create it.</p>

        {err && (
          <div className="mt-4 flex items-start gap-2 text-sm bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 rounded-xl px-4 py-3">
            <span className="flex-1">{err}</span>
            <button onClick={() => setErr(null)} aria-label="Dismiss" className="cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        )}

        <form onSubmit={create} className="mt-5 space-y-4">
          <div className="flex gap-3">
            <label className="flex-1 block">
              <span className="block text-xs font-bold text-on-surface-variant mb-1.5">Name this pass</span>
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. UNILAG ambassadors" maxLength={80} required
                className="w-full bg-surface-container border border-outline-variant/30 rounded-xl px-3.5 py-3 text-sm text-on-surface outline-none focus:border-primary" />
            </label>
            <label className="w-32 block">
              <span className="block text-xs font-bold text-on-surface-variant mb-1.5">How many people</span>
              <input type="number" min={1} max={500} value={uses} onChange={(e) => setUses(e.target.value)} required
                className="w-full bg-surface-container border border-outline-variant/30 rounded-xl px-3.5 py-3 text-sm text-on-surface outline-none focus:border-primary" />
            </label>
          </div>
          <button disabled={busy === "create"} className="w-full flex items-center justify-center gap-2 bg-gradient-to-br from-primary to-primary-container text-on-primary font-bold text-sm py-3.5 rounded-xl cursor-pointer disabled:opacity-60">
            {busy === "create" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Create link
          </button>
        </form>

        <div className="mt-5 space-y-3">
          {passes === null && <p className="text-sm text-on-surface-variant flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>}
          {passes?.length === 0 && !err && <p className="text-sm text-on-surface-variant">No passes yet.</p>}
          {passes?.map((p) => {
            const end = endOf(p);
            const open = !p.closed_at && end > now;
            const full = p.used >= p.max_uses;
            return (
              <div key={p.id} className={`border border-outline-variant/20 rounded-2xl p-4 bg-surface-container ${open ? "" : "opacity-70"}`}>
                <div className="flex items-center justify-between gap-3">
                  <b className="text-on-surface truncate">{p.label}</b>
                  {open ? (
                    <span className={`${pill} bg-green-500/15 text-green-600 dark:text-green-400 shrink-0`}>● {full ? "Full" : "Open"} · closes in {left(end - now)}</span>
                  ) : (
                    <span className={`${pill} bg-on-surface/10 text-on-surface-variant shrink-0`}>Closed</span>
                  )}
                </div>
                {open ? (
                  <>
                    <div className="flex gap-2 mt-3 items-center">
                      <code className="flex-1 min-w-0 truncate text-[13px] font-semibold bg-primary/10 text-primary rounded-lg px-3 py-2.5">{linkFor(p.token).replace(/^https?:\/\//, "")}</code>
                      <button onClick={() => copy(p.token)} className="flex items-center gap-1.5 text-xs font-bold border border-outline-variant/40 rounded-lg px-3 py-2.5 text-on-surface-variant hover:text-on-surface cursor-pointer">
                        {copied === p.token ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
                      </button>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-3">{p.used} of {p.max_uses} signed up</p>
                    <div className="h-1.5 rounded-full bg-on-surface/10 mt-2"><div className="h-1.5 rounded-full bg-primary-container" style={{ width: `${Math.min(100, (p.used / p.max_uses) * 100)}%` }} /></div>
                    <div className="flex justify-end mt-3">
                      <button disabled={busy === p.id} onClick={() => run(p.id, () => closePassAction(p.id), `Close "${p.label}" now? The link stops working and ambassadors you haven't approved lose access.`)}
                        className="text-xs font-bold text-red-600 dark:text-red-400 border border-red-500/30 rounded-lg px-3 py-2 cursor-pointer disabled:opacity-60">
                        {busy === p.id ? "Closing…" : "Close link now"}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-on-surface-variant mt-1.5">{p.used} of {p.max_uses} signed up · closed {ago(now - end)}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className={card}>
        <h2 className="font-headline text-xl font-extrabold text-on-surface">Ambassadors</h2>
        <p className="text-sm text-on-surface-variant mt-1">Testers from your passes. Approve anyone you want to keep.</p>
        <div className="mt-4 divide-y divide-outline-variant/15">
          {people.length === 0 && <p className="text-sm text-on-surface-variant py-3">No one has signed up yet.</p>}
          {people.map((a) => {
            const pass = passById.get(a.pass_id);
            const end = pass ? endOf(pass) : 0;
            const live = !!pass && !pass.closed_at && end > now;
            return (
              <div key={a.id} className="flex items-center gap-3 py-3.5">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0 ${a.approved_at || live ? "bg-primary/15 text-primary" : "bg-on-surface/10 text-on-surface-variant"}`}>
                  {initials(a.full_name, a.email)}
                </div>
                <div className="flex-1 min-w-0">
                  <b className="block text-on-surface truncate">{a.full_name || a.email}</b>
                  <span className="block text-xs text-on-surface-variant truncate">{a.email}{pass ? ` · ${pass.label}` : ""}</span>
                  <div className="mt-1.5">
                    {a.approved_at ? (
                      <span className={`${pill} bg-green-500/15 text-green-600 dark:text-green-400`}>✓ Approved · full access</span>
                    ) : !a.user_id ? (
                      <span className={`${pill} bg-on-surface/10 text-on-surface-variant`}>Signing up…</span>
                    ) : live ? (
                      <><span className={`${pill} bg-primary/15 text-primary`}>Ambassador · testing</span> <span className="text-xs text-on-surface-variant">ends in {left(end - now)}</span></>
                    ) : (
                      <span className={`${pill} bg-on-surface/10 text-on-surface-variant`}>Test ended · not approved</span>
                    )}
                  </div>
                </div>
                {!a.approved_at && a.user_id && (
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button disabled={busy === a.id} onClick={() => run(a.id, () => approveAmbassadorAction(a.id))}
                      className="text-xs font-bold rounded-lg px-3 py-2 cursor-pointer disabled:opacity-60 bg-gradient-to-br from-primary to-primary-container text-on-primary">
                      Approve
                    </button>
                    <button disabled={busy === a.id} onClick={() => run(a.id, () => removeAmbassadorAction(a.id), `Delete ${a.full_name || a.email}'s account?`)}
                      className="flex items-center justify-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 border border-red-500/30 rounded-lg px-3 py-1.5 cursor-pointer disabled:opacity-60">
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
