"use client";

import AdminFileLink from "./AdminFileLink";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, FileUp, Loader2, Save, Search, Trash2 } from "lucide-react";
import { NOTE_FOLDERS } from "@/lib/noteFolders";
import { createClient } from "@/lib/supabase";
import { adminUploadUrlAction, deleteTemplateAction, listNotesAction, replaceNoteFileAction, updateNoteAction, type NoteRow } from "@/app/actions/admin";

const folderName = (slug: string) => {
  const f = NOTE_FOLDERS.find((x) => x.slug === slug);
  return f ? f.label || f.name : "Not in a folder";
};

/** Admin list of every Summary Note: rename, move to another course, replace the file, or delete. */
export default function NotesManager() {
  const [rows, setRows] = useState<NoteRow[] | null>(null);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<NoteRow | null>(null);

  const load = () => listNotesAction().then(setRows);
  useEffect(() => {
    listNotesAction().then(setRows);
  }, []);

  const counts = (rows || []).reduce<Record<string, number>>((acc, r) => {
    acc[r.folder] = (acc[r.folder] || 0) + 1;
    return acc;
  }, {});
  const q = query.trim().toLowerCase();
  const visible = (rows || []).filter((r) => (filter === "all" || r.folder === filter) && (!q || r.title.toLowerCase().includes(q)));

  async function save(form: HTMLFormElement, id: string) {
    setBusy(id);
    const fd = new FormData(form);
    const res = await updateNoteAction(id, String(fd.get("title") || ""), String(fd.get("folder") || ""));
    setFeedback({ ok: res.success, text: res.success ? res.message || "Saved." : res.error || "Couldn't save." });
    setBusy(null);
    if (res.success) load();
  }

  async function remove(row: NoteRow) {
    if (!confirm(`Delete "${row.title}"? Students will no longer see it.`)) return;
    setBusy(row.id);
    const res = await deleteTemplateAction(row.id);
    setFeedback({ ok: res.success, text: res.success ? `"${row.title}" deleted.` : res.error || "Couldn't delete." });
    setBusy(null);
    if (res.success) load();
  }

  async function replaceFile(row: NoteRow, file: File) {
    setBusy(row.id);
    setFeedback(null);
    try {
      const link = await adminUploadUrlAction("Summary Notes", file.name);
      if (!link.path || !link.token) throw new Error(link.error || "Couldn't start the upload.");
      const { error } = await createClient().storage.from("contributions").uploadToSignedUrl(link.path, link.token, file, {
        contentType: file.type || "application/octet-stream",
      });
      if (error) throw new Error(`Upload failed: ${error.message}`);
      const res = await replaceNoteFileAction(row.id, link.path);
      setFeedback({ ok: res.success, text: res.success ? `"${row.title}": ${res.message}` : res.error || "Couldn't replace the file." });
      if (res.success) load();
    } catch (e) {
      setFeedback({ ok: false, text: e instanceof Error ? e.message : "Couldn't replace the file." });
    }
    setBusy(null);
  }

  return (
    <div className="max-w-5xl space-y-6 animate-in fade-in duration-300">
      <div>
        <h2 className="font-headline text-2xl font-bold text-on-surface mb-1">Manage notes</h2>
        <p className="text-sm text-on-surface-variant">
          See where every note went. Rename a note, move it to another course, replace its file if the wrong one was uploaded, or delete it. Changes show in Summary Notes straight away.
        </p>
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
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Course"
          className="bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2 text-sm font-bold"
        >
          <option value="all">All courses ({rows?.length ?? 0})</option>
          {NOTE_FOLDERS.map((f) => (
            <option key={f.slug} value={f.slug}>
              {f.label || f.name} ({counts[f.slug] || 0})
            </option>
          ))}
        </select>
        <div className="relative ml-auto">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes"
            className="pl-9 pr-3 py-2 rounded-xl bg-surface-container border border-outline-variant/20 text-sm outline-none focus:border-primary/50"
          />
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt,.md"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f && replacing) replaceFile(replacing, f);
        }}
      />

      {rows === null ? (
        <p className="flex items-center gap-2 text-on-surface-variant">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading notes…
        </p>
      ) : visible.length === 0 ? (
        <p className="text-on-surface-variant">No notes here.</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-on-surface-variant">{visible.length} note{visible.length === 1 ? "" : "s"}{filter !== "all" ? ` in ${folderName(filter)}` : ""}</p>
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
                aria-label="Note title"
                className="flex-1 min-w-[14rem] bg-surface-container-low border border-outline-variant/20 rounded-lg px-3 py-2 text-sm text-on-surface outline-none focus:border-primary/50"
              />
              <select
                name="folder"
                defaultValue={row.folder}
                aria-label={`Course for ${row.title}`}
                className="bg-surface-container-low border border-outline-variant/20 rounded-lg px-3 py-2 text-sm max-w-[15rem]"
              >
                {!row.folder && <option value="" disabled>Choose course</option>}
                {NOTE_FOLDERS.map((f) => (
                  <option key={f.slug} value={f.slug}>
                    {f.label || f.name}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={busy === row.id} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold disabled:opacity-50">
                {busy === row.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save
              </button>
              <button
                type="button"
                disabled={busy === row.id}
                onClick={() => {
                  setReplacing(row);
                  fileRef.current?.click();
                }}
                title="Replace the file"
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant/30 text-on-surface-variant hover:text-primary text-xs font-bold disabled:opacity-50"
              >
                <FileUp className="w-3.5 h-3.5" /> Replace file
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
