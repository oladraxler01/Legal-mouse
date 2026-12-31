"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, RefreshCw, Search } from "lucide-react";
import { activityReportAction, type ActivityReport } from "@/app/actions/activity";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "Never";

export default function ActivityManager() {
  const [r, setR] = useState<ActivityReport | null>(null);
  const [busy, setBusy] = useState(true);
  const [q, setQ] = useState("");

  async function load() {
    setBusy(true);
    setR(await activityReportAction());
    setBusy(false);
  }
  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect -- initial load
  }, []);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (r?.rows || []).filter((x) => !s || `${x.name} ${x.email} ${x.student_id || ""}`.toLowerCase().includes(s));
  }, [r, q]);

  function csv() {
    const head = ["Rank", "Name", "Email", "Student ID", "Signed up", "Last opened", "Days active (30 days)", "Opens (30 days)", "Opens today", "Streak"];
    const lines = rows.map((x, i) => [i + 1, x.name, x.email, x.student_id || "", when(x.signed_up), when(x.last_open), x.days_active_30, x.opens_30, x.opens_today, x.streak]);
    const text = [head, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = `legal-mouse-activity-${new Date().toLocaleDateString("en-CA")}.csv`;
    a.click();
  }

  if (!r) return <div className="p-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  const max = Math.max(1, ...r.daily.map((d) => d.people));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-headline font-bold text-on-surface">Activity</h2>
          <p className="text-sm text-on-surface-variant">Who has an account, and how often they open the app. Most active first.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-surface-container px-4 py-2.5 text-sm font-bold">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Refresh
          </button>
          <button onClick={csv} disabled={!rows.length} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            <Download className="w-4 h-4" /> Download list
          </button>
        </div>
      </div>

      {r.error && <p className="rounded-xl bg-amber-50 text-amber-900 px-4 py-3 text-sm">{r.error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          ["Accounts", r.accounts],
          ["New today", r.joined_today],
          ["Opened app today", r.active_today],
          ["Active last 7 days", r.active_7],
        ].map(([t, v]) => (
          <div key={t} className="rounded-2xl bg-surface-container px-4 py-3">
            <p className="text-xs font-bold text-on-surface-variant">{t}</p>
            <p className="text-2xl font-extrabold text-on-surface mt-1">{v}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-surface-container px-4 py-4">
        <p className="text-xs font-bold text-on-surface-variant mb-3">People who opened the app each day (last 14 days)</p>
        <div className="flex items-end gap-1.5 h-28">
          {r.daily.map((d) => (
            <div key={d.day} className="flex-1 flex flex-col items-center gap-1" title={`${d.day}: ${d.people}`}>
              <span className="text-[10px] font-bold text-on-surface-variant">{d.people || ""}</span>
              <div className="w-full rounded-t-md bg-primary" style={{ height: `${(d.people / max) * 72}px`, minHeight: d.people ? 4 : 1, opacity: d.people ? 1 : 0.15 }} />
              <span className="text-[9px] text-on-surface-variant">{d.day.slice(8)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or student ID" className="w-full h-11 rounded-xl border-[1.5px] border-outline-variant/40 focus:border-primary bg-surface-container-lowest pl-9 pr-3 text-sm outline-none" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-outline-variant/30">
        <table className="w-full text-sm">
          <thead className="bg-surface-container text-left text-xs text-on-surface-variant">
            <tr>
              <th className="px-3 py-2.5">#</th>
              <th className="px-3 py-2.5">Student</th>
              <th className="px-3 py-2.5">Signed up</th>
              <th className="px-3 py-2.5">Last opened</th>
              <th className="px-3 py-2.5 text-right">Days active (30d)</th>
              <th className="px-3 py-2.5 text-right">Opens (30d)</th>
              <th className="px-3 py-2.5 text-right">Today</th>
              <th className="px-3 py-2.5 text-right">Streak</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x, i) => (
              <tr key={x.id} className="border-t border-outline-variant/20">
                <td className="px-3 py-2.5 font-bold text-on-surface-variant">{i + 1}</td>
                <td className="px-3 py-2.5">
                  <p className="font-bold text-on-surface">{x.name || "No name"}{x.student_id && <span className="ml-2 text-xs font-normal text-on-surface-variant">{x.student_id}</span>}</p>
                  <p className="text-xs text-on-surface-variant">{x.email}</p>
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap">{when(x.signed_up)}</td>
                <td className="px-3 py-2.5 whitespace-nowrap">{when(x.last_open)}</td>
                <td className="px-3 py-2.5 text-right font-bold">{x.days_active_30}</td>
                <td className="px-3 py-2.5 text-right">{x.opens_30}</td>
                <td className="px-3 py-2.5 text-right">{x.opens_today}</td>
                <td className="px-3 py-2.5 text-right">{x.streak}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan={8} className="px-3 py-8 text-center text-on-surface-variant">No accounts yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
