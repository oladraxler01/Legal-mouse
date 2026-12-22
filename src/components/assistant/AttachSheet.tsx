"use client";

import { useEffect, useMemo, useState } from "react";
import { Camera, FileText, Folder, Loader2, Search, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { NOTE_TAG_PREFIX, isNoteTag } from "@/lib/noteFolders";

type Note = { id: string; title: string; course_tag: string | null };

/** "Add a document": choose a file, take a photo, or use one of the Summary Notes. */
export default function AttachSheet({
  onClose,
  onFile,
  onPhoto,
  onNote,
  slotsLeft,
}: {
  onClose: () => void;
  onFile: () => void;
  onPhoto: () => void;
  onNote: (note: { id: string; title: string }) => void;
  slotsLeft: number;
}) {
  const [picking, setPicking] = useState(false);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!picking || notes) return;
    createClient()
      .from("notes")
      .select("id, title, course_tag")
      .order("title")
      .limit(500)
      .then(({ data }) => setNotes(((data as Note[]) || []).filter((n) => isNoteTag(n.course_tag))));
  }, [picking, notes]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (notes || []).filter((n) => !t || n.title.toLowerCase().includes(t) || (n.course_tag || "").toLowerCase().includes(t)).slice(0, 80);
  }, [notes, q]);

  const opt = "w-full flex items-center gap-3.5 py-3 px-1 text-left border-b border-outline-variant/10 last:border-0 cursor-pointer";
  const ic = "w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0";

  return (
    <div className="fixed inset-0 z-[60] flex items-end md:items-center justify-center" role="dialog" aria-label="Add a document">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-3xl p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:pb-5 shadow-2xl max-h-[80dvh] flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-headline font-bold text-lg text-on-surface">{picking ? "Pick a note" : "Add a document"}</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {picking ? "The AI will read the note you choose." : `PDF, Word or a photo of a page · up to 15 MB · ${slotsLeft} more for this brief`}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!picking ? (
          <div className="mt-3">
            <button className={opt} onClick={onFile}>
              <span className={ic}><Upload className="w-5 h-5" /></span>
              <span><b className="block text-sm text-on-surface">Choose a file</b><span className="text-xs text-on-surface-variant">Judgments, case files, notes</span></span>
            </button>
            <button className={opt} onClick={onPhoto}>
              <span className={ic}><Camera className="w-5 h-5" /></span>
              <span><b className="block text-sm text-on-surface">Take a photo</b><span className="text-xs text-on-surface-variant">Snap a page from a textbook or handout</span></span>
            </button>
            <button className={opt} onClick={() => setPicking(true)}>
              <span className={ic}><Folder className="w-5 h-5" /></span>
              <span><b className="block text-sm text-on-surface">From Summary Notes</b><span className="text-xs text-on-surface-variant">Use a note already in Legal Mouse</span></span>
            </button>
          </div>
        ) : (
          <div className="mt-3 flex flex-col min-h-0">
            <label className="flex items-center gap-2 bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2.5">
              <Search className="w-4 h-4 text-on-surface-variant/60" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" className="flex-1 bg-transparent outline-none text-base text-on-surface" />
            </label>
            <div className="mt-2 overflow-y-auto min-h-0 -mx-1 px-1">
              {notes === null && <p className="py-4 text-sm text-on-surface-variant flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading notes…</p>}
              {notes && shown.length === 0 && <p className="py-4 text-sm text-on-surface-variant">No notes found.</p>}
              {shown.map((n) => (
                <button key={n.id} onClick={() => onNote(n)} className="w-full flex items-center gap-3 py-2.5 text-left border-b border-outline-variant/10 cursor-pointer">
                  <FileText className="w-4 h-4 text-primary shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-on-surface truncate">{n.title}</span>
                    {n.course_tag && <span className="block text-[11px] text-on-surface-variant truncate">{n.course_tag.replace(NOTE_TAG_PREFIX, "")}</span>}
                  </span>
                </button>
              ))}
            </div>
            <button onClick={() => setPicking(false)} className="mt-3 text-sm font-semibold text-primary self-start cursor-pointer">← Back</button>
          </div>
        )}
      </div>
    </div>
  );
}
