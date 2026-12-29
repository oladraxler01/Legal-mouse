"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookMarked, ClipboardPaste, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { addInsightsAction, deleteInsightAction, listInsightsAction, updateInsightAction, type Insight, type InsightInput } from "@/app/actions/insights";

const input = "w-full rounded-xl border-[1.5px] border-outline-variant/40 focus:border-primary bg-surface-container-lowest px-3 text-sm outline-none";
const blank: InsightInput = { latin_term: "", meaning: "", principle: "" };

/** One insight per line: Term | Meaning | Principle (a tab between them works too, e.g. pasted from a spreadsheet). */
function parsePaste(text: string) {
  const ok: InsightInput[] = [];
  const bad: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const parts = (line.includes("|") ? line.split("|") : line.split("\t")).map((p) => p.trim());
    if (parts.length < 3 || !parts[0] || !parts[1] || !parts.slice(2).join(" ")) bad.push(i + 1);
    else ok.push({ latin_term: parts[0], meaning: parts[1], principle: parts.slice(2).join(" | ") });
  });
  return { ok, bad };
}

function Fields({ v, set }: { v: InsightInput; set: (v: InsightInput) => void }) {
  return (
    <div className="grid gap-3">
      <label className="block">
        <span className="text-xs font-bold text-on-surface-variant">Latin term or maxim</span>
        <input value={v.latin_term} onChange={(e) => set({ ...v, latin_term: e.target.value })} maxLength={200} placeholder="e.g. Audi alteram partem" className={`${input} h-11 mt-1`} />
      </label>
      <label className="block">
        <span className="text-xs font-bold text-on-surface-variant">Meaning</span>
        <input value={v.meaning} onChange={(e) => set({ ...v, meaning: e.target.value })} maxLength={600} placeholder="e.g. Hear the other side." className={`${input} h-11 mt-1`} />
      </label>
      <label className="block">
        <span className="text-xs font-bold text-on-surface-variant">Principle (how it&apos;s used in law)</span>
        <textarea value={v.principle} onChange={(e) => set({ ...v, principle: e.target.value })} maxLength={2000} rows={3} placeholder="e.g. A rule of natural justice: no one should be judged without a fair chance to respond." className={`${input} py-2.5 mt-1 resize-y`} />
      </label>
    </div>
  );
}

export default function InsightsManager() {
  const [rows, setRows] = useState<Insight[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [mode, setMode] = useState<"one" | "many">("one");
  const [draft, setDraft] = useState<InsightInput>(blank);
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<{ id: string; v: InsightInput } | null>(null);

  const load = useCallback(async () => {
    const r = await listInsightsAction();
    setRows(r.rows);
    if (r.error) setErr(r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const parsed = useMemo(() => parsePaste(paste), [paste]);
  const shown = (rows || []).filter((r) => {
    const t = q.trim().toLowerCase();
    return !t || [r.latin_term, r.meaning, r.principle].some((x) => x.toLowerCase().includes(t));
  });

  async function save(items: InsightInput[], after: () => void) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    const r = await addInsightsAction(items);
    setBusy(false);
    if (r.error) return setErr(r.error);
    after();
    setMsg(
      `Added ${r.added} insight${r.added === 1 ? "" : "s"}.` +
        (r.skipped.length ? ` Skipped ${r.skipped.length} already in the list: ${r.skipped.slice(0, 5).join(", ")}${r.skipped.length > 5 ? "…" : ""}.` : "")
    );
    load();
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest px-4 py-3">
          <b className="font-headline text-2xl font-extrabold block">{rows ? rows.length : "…"}</b>
          <span className="text-xs font-semibold text-on-surface-variant">Legal insights</span>
        </div>
        <p className="text-sm text-on-surface-variant flex-1 min-w-[240px]">
          Students see one on their Home screen each day, and all of them on the Legal Insights page. New ones show straight away.
        </p>
      </div>

      {err && <p className="rounded-xl bg-red-50 text-red-700 border border-red-200 px-4 py-3 text-sm">{err}</p>}
      {msg && <p className="rounded-xl bg-green-50 text-green-800 border border-green-200 px-4 py-3 text-sm">{msg}</p>}

      <section className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-5">
        <div className="flex gap-2 mb-4">
          {([["one", "Add one", Plus], ["many", "Paste many", ClipboardPaste]] as const).map(([k, l, Icon]) => (
            <button key={k} onClick={() => setMode(k)} className={`h-9 px-4 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${mode === k ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant"}`}>
              <Icon className="w-4 h-4" /> {l}
            </button>
          ))}
        </div>

        {mode === "one" ? (
          <>
            <Fields v={draft} set={setDraft} />
            <button
              disabled={busy || !draft.latin_term.trim() || !draft.meaning.trim() || !draft.principle.trim()}
              onClick={() => save([draft], () => setDraft(blank))}
              className="mt-4 h-11 px-5 rounded-xl bg-primary text-on-primary font-bold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add insight
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-on-surface-variant mb-2">
              One insight per line: <b className="text-on-surface">Term | Meaning | Principle</b>. You can also copy three columns from Excel or Google Sheets.
            </p>
            <textarea
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              rows={8}
              placeholder={"Audi alteram partem | Hear the other side. | No one should be judged without a fair chance to respond.\nNemo judex in causa sua | No one should be a judge in their own cause. | A judge must not decide a case they have an interest in."}
              className={`${input} py-2.5 font-mono text-[13px] resize-y`}
            />
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <button
                disabled={busy || parsed.ok.length === 0 || parsed.bad.length > 0}
                onClick={() => save(parsed.ok, () => setPaste(""))}
                className="h-11 px-5 rounded-xl bg-primary text-on-primary font-bold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardPaste className="w-4 h-4" />} Add {parsed.ok.length || ""} insight{parsed.ok.length === 1 ? "" : "s"}
              </button>
              {parsed.bad.length > 0 && (
                <span className="text-sm font-semibold text-red-700">
                  Line{parsed.bad.length > 1 ? "s" : ""} {parsed.bad.slice(0, 8).join(", ")} need{parsed.bad.length > 1 ? "" : "s"} all three parts.
                </span>
              )}
            </div>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-5">
        <div className="h-10 rounded-xl border border-outline-variant/30 flex items-center gap-2 px-3 text-sm mb-3">
          <Search className="w-4 h-4 text-on-surface-variant" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search insights" className="flex-1 bg-transparent outline-none" />
        </div>
        {!rows ? (
          <p className="text-sm text-on-surface-variant py-4">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="text-sm text-on-surface-variant py-4 text-center">{rows.length ? "No match." : "No insights yet. Add the first one above."}</p>
        ) : (
          <div className="divide-y divide-outline-variant/15">
            {shown.map((r) =>
              editing?.id === r.id ? (
                <div key={r.id} className="py-4">
                  <Fields v={editing.v} set={(v) => setEditing({ id: r.id, v })} />
                  <div className="flex gap-2 mt-3">
                    <button
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        const res = await updateInsightAction(r.id, editing.v);
                        setBusy(false);
                        if (res.error) return setErr(res.error);
                        setEditing(null);
                        setMsg("Saved.");
                        load();
                      }}
                      className="h-9 px-4 rounded-lg bg-primary text-on-primary font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      Save
                    </button>
                    <button onClick={() => setEditing(null)} className="h-9 px-4 rounded-lg border border-outline-variant/40 font-bold text-xs flex items-center gap-1 cursor-pointer"><X className="w-3.5 h-3.5" /> Cancel</button>
                  </div>
                </div>
              ) : (
                <div key={r.id} className="py-3 flex gap-3 items-start">
                  <BookMarked className="w-4 h-4 text-primary mt-1 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <b className="block">{r.latin_term}</b>
                    <p className="text-sm italic text-on-surface-variant">{r.meaning}</p>
                    <p className="text-sm text-on-surface-variant mt-1 line-clamp-2">{r.principle}</p>
                  </div>
                  <button onClick={() => setEditing({ id: r.id, v: { latin_term: r.latin_term, meaning: r.meaning, principle: r.principle } })} aria-label={`Edit ${r.latin_term}`} className="p-2 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-high cursor-pointer"><Pencil className="w-4 h-4" /></button>
                  <button
                    onClick={async () => {
                      if (!confirm(`Delete "${r.latin_term}"?`)) return;
                      const res = await deleteInsightAction(r.id);
                      if (res.error) setErr(res.error);
                      else {
                        setMsg(`Deleted "${r.latin_term}".`);
                        load();
                      }
                    }}
                    aria-label={`Delete ${r.latin_term}`}
                    className="p-2 rounded-lg text-on-surface-variant hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )
            )}
          </div>
        )}
      </section>
    </div>
  );
}
