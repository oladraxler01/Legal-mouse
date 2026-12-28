"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, Loader2, Search } from "lucide-react";
import { listSchoolsAction, startNewSessionAction, type SchoolRow } from "@/app/actions/courses";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Admin: start a new academic session for a school, so its students pick their 5 courses again. */
export default function SessionsManager() {
  const [rows, setRows] = useState<SchoolRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<SchoolRow | null>(null);
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    const r = await listSchoolsAction();
    setRows(r.rows);
    setErr(r.error || null);
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const start = async (row: SchoolRow) => {
    setConfirm(null);
    setBusy(row.school_key);
    const r = await startNewSessionAction(row.school_key, row.school);
    setBusy(null);
    if (!r.success) return setErr(r.error || "Couldn't start the new session.");
    setRows((rs) => (rs || []).map((x) => (x.school_key === row.school_key ? { ...x, started_at: r.started_at || null } : x)));
  };

  const shown = (rows || []).filter((r) => !q.trim() || r.school.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="bg-surface-container-low border border-outline-variant/15 rounded-3xl p-6 md:p-7">
      <h2 className="font-headline font-extrabold text-xl text-on-surface flex items-center gap-2">
        <CalendarClock className="w-5 h-5 text-primary" /> Academic sessions
      </h2>
      <p className="text-sm text-on-surface-variant mt-1 mb-5">
        When a campus ambassador tells you a school has started a new session, press <b>New session</b>. Those students then pick their 5 courses again, and any ₦500 extra courses end.
      </p>

      <label className="flex items-center gap-2.5 bg-surface-container border border-outline-variant/20 rounded-xl px-4 h-11 mb-4 max-w-md">
        <Search className="w-4 h-4 text-on-surface-variant/60" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search schools" className="flex-1 bg-transparent outline-none text-sm" />
      </label>

      {err && <p className="text-sm text-red-600 mb-4">{err}</p>}
      {!rows && <Loader2 className="w-6 h-6 animate-spin text-primary" />}

      <div className="divide-y divide-outline-variant/15">
        {shown.map((r) => (
          <div key={r.school_key || "none"} className="flex items-center gap-4 py-3">
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-on-surface truncate">{r.school}</p>
              <p className="text-xs text-on-surface-variant">
                {r.students != null && `${r.students} signed up · `}
                {r.started_at ? `Session started ${date(r.started_at)}` : "No new session yet"}
              </p>
            </div>
            <button
              onClick={() => setConfirm(r)}
              disabled={busy === r.school_key}
              className="shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {busy === r.school_key && <Loader2 className="w-3.5 h-3.5 animate-spin" />} New session
            </button>
          </div>
        ))}
      </div>

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setConfirm(null)} />
          <div className="relative bg-surface-container-lowest rounded-3xl p-6 max-w-sm w-full shadow-2xl">
            <p className="font-headline font-extrabold text-lg text-on-surface">Start a new session for {confirm.school}?</p>
            <p className="text-sm text-on-surface-variant mt-2">Every student from this school will pick 5 courses again next time they open the app. Their ₦500 extra courses for the old session end. This can&apos;t be undone.</p>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setConfirm(null)} className="flex-1 h-11 rounded-xl bg-surface-container font-bold text-sm cursor-pointer">Cancel</button>
              <button onClick={() => start(confirm)} className="flex-1 h-11 rounded-xl bg-primary text-on-primary font-bold text-sm cursor-pointer">Start new session</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
