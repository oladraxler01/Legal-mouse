"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Search, Trash2 } from "lucide-react";
import { deleteContentAction, listContentAction, type ContentKind, type ContentRow } from "@/app/actions/admin";

const KINDS: { id: ContentKind; label: string }[] = [
  { id: "notes", label: "Summary Notes" },
  { id: "authorities", label: "Authorities" },
  { id: "videos", label: "Video Vault" },
  { id: "announcements", label: "Announcements" },
  { id: "questions", label: "Community questions" },
  { id: "answers", label: "Community answers" },
];

/** Admin: find anything that was posted (by the team or by students) and delete it. Templates have their own tab. */
export default function ContentManager() {
  const [kind, setKind] = useState<ContentKind>("notes");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<ContentRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async (k: ContentKind, q: string) => {
    setRows(null);
    const res = await listContentAction(k, q);
    setRows(res.rows);
    setErr(res.error || null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load when the content type changes
    load(kind, "");
  }, [kind, load]);

  async function remove(r: ContentRow) {
    if (!confirm(`Delete "${r.title.slice(0, 80)}"? This can't be undone.`)) return;
    setBusy(r.id);
    const res = await deleteContentAction(kind, r.id);
    setBusy(null);
    if (!res.success) return setMsg(res.error || "Couldn't delete it.");
    setMsg("Deleted.");
    setRows((cur) => (cur || []).filter((x) => x.id !== r.id));
  }

  return (
    <div className="max-w-5xl space-y-5 animate-in fade-in duration-300">
      <div>
        <h2 className="font-headline text-2xl font-bold text-on-surface mb-1">Manage content</h2>
        <p className="text-sm text-on-surface-variant">Find anything that was posted by mistake and delete it. Uploaded files are removed from storage too. Templates are managed in the Templates tab.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button key={k.id} onClick={() => { setKind(k.id); setSearch(""); setMsg(null); }} className={`px-4 py-2 rounded-full text-xs font-bold ${kind === k.id ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"}`}>
            {k.label}
          </button>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); load(kind, search); }} className="flex gap-2">
        <div className="flex-1 flex items-center gap-2 rounded-xl bg-surface-container-low border border-outline-variant/30 px-3">
          <Search className="w-4 h-4 text-on-surface-variant" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title" className="flex-1 bg-transparent py-2.5 text-sm outline-none text-on-surface" />
        </div>
        <button className="px-4 py-2.5 rounded-xl bg-surface-container-high text-sm font-bold">Search</button>
      </form>
      {msg && <p className="rounded-xl px-4 py-3 text-sm bg-primary/10 text-primary font-medium">{msg}</p>}
      {err && <p className="rounded-xl px-4 py-3 text-sm bg-red-500/10 text-red-600">{err}</p>}
      {rows === null ? (
        <p className="flex items-center gap-2 text-on-surface-variant"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-on-surface-variant text-sm">Nothing here.</p>
      ) : (
        <div className="rounded-2xl border border-outline-variant/20 divide-y divide-outline-variant/15">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center gap-4 p-4">
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-on-surface truncate">{r.title || "(empty)"}</p>
                <p className="text-xs text-on-surface-variant truncate">
                  {r.detail}
                  {r.created_at && ` · ${new Date(r.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}`}
                </p>
              </div>
              <button onClick={() => remove(r)} disabled={busy === r.id} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-high text-red-600 text-xs font-bold disabled:opacity-50">
                {busy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} Delete
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-on-surface-variant">Showing the latest 500 items. Search narrows the list.</p>
    </div>
  );
}
