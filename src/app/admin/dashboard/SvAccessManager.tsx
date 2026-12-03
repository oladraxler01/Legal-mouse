"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Undo2 } from "lucide-react";
import { grantSvAccessAction, listSvAccessAction, revokeSvAccessAction, type SvAccessRow } from "@/app/actions/admin";

const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
const field = "rounded-xl bg-surface-container-low border border-outline-variant/30 px-3 py-2.5 text-sm text-on-surface outline-none focus:border-primary/60";

/** Admin: see who has paid Project Supervisor access, and grant or revoke it (bank transfers, promos, refunds). */
export default function SvAccessManager() {
  const [rows, setRows] = useState<SvAccessRow[] | null>(null);
  const [form, setForm] = useState({ email: "", kind: "student" as "student" | "supervisor", months: 12, note: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [now] = useState(() => Date.now());

  const load = () => listSvAccessAction().then(setRows);
  useEffect(() => {
    load();
  }, []);

  async function grant(e: React.FormEvent) {
    e.preventDefault();
    if (!form.email.trim()) return;
    setBusy("grant");
    const res = await grantSvAccessAction(form);
    setBusy(null);
    setMsg(res.success ? { ok: true, text: `${form.email} has ${form.kind} access until ${fmt(res.expires!)}.` } : { ok: false, text: res.error || "That didn't work." });
    if (res.success) {
      setForm({ ...form, email: "", note: "" });
      load();
    }
  }

  async function revoke(r: SvAccessRow) {
    if (!confirm(`End ${r.email || r.name}'s ${r.kind} access now?`)) return;
    setBusy(r.user_id + r.kind);
    const res = await revokeSvAccessAction(r.user_id, r.kind);
    setBusy(null);
    setMsg(res.success ? { ok: true, text: "Access ended." } : { ok: false, text: res.error || "That didn't work." });
    if (res.success) load();
  }

  return (
    <div className="space-y-4 pt-6 border-t border-outline-variant/20">
      <div>
        <h3 className="font-headline text-xl font-bold text-on-surface mb-1">Paid access</h3>
        <p className="text-sm text-on-surface-variant">Paystack payments activate access automatically. Use this for bank transfers, free trials or fixing a payment problem. Granting adds months on top of any active access.</p>
      </div>
      <form onSubmit={grant} className="flex flex-wrap gap-2 items-center">
        <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Account email" className={`${field} flex-1 min-w-[14rem]`} />
        <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "student" | "supervisor" })} className={field}>
          <option value="student">Final-year student</option>
          <option value="supervisor">Lecturer</option>
        </select>
        <input type="number" min={1} max={36} value={form.months} onChange={(e) => setForm({ ...form, months: Number(e.target.value) })} className={`${field} w-24`} aria-label="Months" />
        <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Note (e.g. transfer ref)" className={`${field} min-w-[12rem]`} />
        <button disabled={busy === "grant"} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-bold disabled:opacity-50">
          {busy === "grant" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Grant
        </button>
      </form>
      {msg && <p className={`rounded-xl px-4 py-3 text-sm font-medium ${msg.ok ? "bg-primary/10 text-primary" : "bg-red-500/10 text-red-600"}`}>{msg.text}</p>}
      {rows === null ? (
        <p className="flex items-center gap-2 text-on-surface-variant"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-on-surface-variant text-sm">No one has paid access yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-sm">
            <thead className="bg-surface-container text-left text-xs uppercase tracking-wider text-on-surface-variant">
              <tr><th className="p-3">Account</th><th className="p-3">Plan</th><th className="p-3">Until</th><th className="p-3">Source</th><th className="p-3" /></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const active = new Date(r.expires_at).getTime() > now;
                return (
                  <tr key={r.user_id + r.kind} className="border-t border-outline-variant/15">
                    <td className="p-3"><b>{r.name || "—"}</b><span className="block text-xs text-on-surface-variant">{r.email}</span></td>
                    <td className="p-3">{r.kind === "student" ? "Student" : "Lecturer"}</td>
                    <td className={`p-3 font-bold ${active ? "text-green-600" : "text-on-surface-variant"}`}>{fmt(r.expires_at)}{!active && " (ended)"}</td>
                    <td className="p-3 text-xs">{r.source}{r.note && <span className="block text-on-surface-variant">{r.note}</span>}</td>
                    <td className="p-3 text-right">
                      {active && (
                        <button onClick={() => revoke(r)} disabled={busy === r.user_id + r.kind} className="inline-flex items-center gap-1 text-xs font-bold text-red-600 disabled:opacity-50">
                          <Undo2 className="w-3.5 h-3.5" /> End
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
