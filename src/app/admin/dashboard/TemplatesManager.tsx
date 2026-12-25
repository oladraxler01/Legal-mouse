"use client";

import AdminFileLink from "./AdminFileLink";

import { useEffect, useState } from "react";
import { ExternalLink, Loader2, Save, Search, Trash2 } from "lucide-react";
import { TEMPLATE_FOLDERS } from "@/lib/templateFolders";
import { deleteTemplateAction, listTemplatesAction, updateTemplateAction, type TemplateRow } from "@/app/actions/admin";

/** Admin list of every template: move between Filing / Contracts / Ethics, rename, or delete. */
export default function TemplatesManager() {
  const [rows, setRows] = useState<TemplateRow[] | null>(null);
  const [filter, setFilter] = useState<string>("All");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const load = () => listTemplatesAction().then(setRows);
  useEffect(() => {
    listTemplatesAction().then(setRows);
  }, []);

  const counts = (rows || []).reduce<Record<string, number>>((acc, r) => {
    const k = (TEMPLATE_FOLDERS as readonly string[]).includes(r.course_tag || "") ? (r.course_tag as string) : "Not in a folder";
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const visible = (rows || []).filter((r) => {
    const inFolder = (TEMPLATE_FOLDERS as readonly string[]).includes(r.course_tag || "");
    const matchesFolder = filter === "All" || (filter === "Not in a folder" ? !inFolder : r.course_tag === filter);
    return matchesFolder && r.title.toLowerCase().includes(query.toLowerCase());
  });

  async function save(form: HTMLFormElement, id: string) {
    setBusy(id);
    const fd = new FormData(form);
    fd.set("id", id);
    const res = await updateTemplateAction(fd);
    setFeedback({ ok: res.success, text: res.success ? res.message || "Saved." : res.error || "Couldn't save." });
    setBusy(null);
    if (res.success) load();
  }

  async function remove(row: TemplateRow) {
    if (!confirm(`Delete "${row.title}"? Students will no longer see it.`)) return;
    setBusy(row.id);
    const res = await deleteTemplateAction(row.id);
    setFeedback({ ok: res.success, text: res.success ? `"${row.title}" deleted.` : res.error || "Couldn't delete." });
    setBusy(null);
    if (res.success) load();
  }

  const filters = ["All", ...TEMPLATE_FOLDERS, ...(counts["Not in a folder"] ? ["Not in a folder"] : [])];

  return (
    <div className="max-w-5xl space-y-6 animate-in fade-in duration-300">
      <div>
        <h2 className="font-headline text-2xl font-bold text-on-surface mb-1">Manage templates</h2>
        <p className="text-sm text-on-surface-variant">Move any template between Filing, Contracts and Ethics, rename it, or delete it. Changes show on the Templates page straight away.</p>
      </div>

      {feedback && (
        <button
          onClick={() => setFeedback(null)}
          className={`w-full text-left rounded-xl px-4 py-3 text-sm font-medium ${feedback.ok ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}`}
        >
          {feedback.text}
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-full text-xs font-bold ${filter === f ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"}`}
          >
            {f} {f === "All" ? `(${rows?.length ?? 0})` : `(${counts[f] || 0})`}
          </button>
        ))}
        <div className="relative ml-auto">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates"
            className="pl-9 pr-3 py-2 rounded-xl bg-surface-container border border-outline-variant/20 text-sm outline-none focus:border-primary/50"
          />
        </div>
      </div>

      {rows === null ? (
        <p className="flex items-center gap-2 text-on-surface-variant">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading templates…
        </p>
      ) : visible.length === 0 ? (
        <p className="text-on-surface-variant">No templates here.</p>
      ) : (
        <div className="space-y-2">
          {visible.map((row) => (
            <form
              key={row.id}
              onSubmit={(e) => {
                e.preventDefault();
                save(e.currentTarget, row.id);
              }}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-outline-variant/20 bg-surface-container p-3"
            >
              <input
                name="title"
                defaultValue={row.title}
                aria-label="Template title"
                className="flex-1 min-w-[14rem] bg-surface-container-low border border-outline-variant/20 rounded-lg px-3 py-2 text-sm text-on-surface outline-none focus:border-primary/50"
              />
              <select
                name="course_tag"
                defaultValue={(TEMPLATE_FOLDERS as readonly string[]).includes(row.course_tag || "") ? (row.course_tag as string) : ""}
                aria-label={`Folder for ${row.title}`}
                className="bg-surface-container-low border border-outline-variant/20 rounded-lg px-3 py-2 text-sm"
              >
                <option value="" disabled>
                  Choose folder ({row.course_tag || "none"})
                </option>
                {TEMPLATE_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={busy === row.id} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold disabled:opacity-50">
                {busy === row.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save
              </button>
              {row.file_url && (
                <AdminFileLink url={row.file_url} title="Open file" className="p-2 rounded-lg text-on-surface-variant hover:text-primary">
                  <ExternalLink className="w-4 h-4" />
                </AdminFileLink>
              )}
              <button type="button" onClick={() => remove(row)} title="Delete" className="p-2 rounded-lg text-red-600 hover:bg-red-500/10">
                <Trash2 className="w-4 h-4" />
              </button>
            </form>
          ))}
        </div>
      )}
    </div>
  );
}
