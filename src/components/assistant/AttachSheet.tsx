"use client";

import { useEffect, useMemo, useState } from "react";
import { Camera, FileText, Folder, Loader2, Lock, Search, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { NOTE_FOLDERS, folderForTag, isNoteTag } from "@/lib/noteFolders";
import { FREE_TOPICS } from "@/lib/courses";
import { showLocked, useMyCourses } from "@/lib/coursesClient";

type Note = { id: string; title: string; course_tag: string | null; created_at: string };
type Group = { slug: string; name: string; notes: (Note & { proLocked: boolean })[] };
type Section = { key: "free" | "paid" | "locked" | "all"; title: string; chip?: string; groups: Group[] };

const SECTION_STYLE = {
  free: "text-green-700 dark:text-green-400",
  paid: "text-primary",
  locked: "text-on-surface-variant",
  all: "text-on-surface-variant",
} as const;
const CHIP_STYLE = { free: "bg-green-500/10 text-green-700 dark:text-green-400", paid: "bg-primary/10 text-primary", locked: "", all: "" } as const;
const LOCKED_PREVIEW = 3;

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
      .select("id, title, course_tag, created_at")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(2000)
      .then(({ data }) => setNotes(((data as Note[]) || []).filter((n) => isNoteTag(n.course_tag))));
  }, [picking, notes]);

  const status = useMyCourses();

  // Free courses first, then the ones they paid for, then the rest with a padlock.
  const sections = useMemo<Section[]>(() => {
    if (!notes) return [];
    const t = q.trim().toLowerCase();
    const byCourse = new Map<string, Note[]>();
    for (const n of notes) {
      const f = folderForTag(n.course_tag);
      if (!f) continue;
      byCourse.set(f.slug, [...(byCourse.get(f.slug) || []), n]); // already in topic order
    }
    const groups: Group[] = NOTE_FOLDERS.filter((f) => byCourse.has(f.slug)).map((f) => {
      const name = f.label || f.name;
      const list = byCourse.get(f.slug)!.map((n, i) => ({ ...n, proLocked: !!status?.enabled && !status.pro && i >= FREE_TOPICS }));
      return { slug: f.slug, name, notes: t ? list.filter((n) => n.title.toLowerCase().includes(t) || name.toLowerCase().includes(t)) : list };
    }).filter((g) => g.notes.length);
    if (!status?.enabled) return [{ key: "all", title: "Summary Notes", groups }];
    const pick = (keep: (slug: string) => boolean) => groups.filter((g) => keep(g.slug));
    return ([
      { key: "free", title: "Your courses", chip: "Free", groups: pick((s) => status.picked.includes(s)) },
      { key: "paid", title: "Courses you added", chip: "Paid", groups: pick((s) => status.paid.includes(s) && !status.picked.includes(s)) },
      { key: "locked", title: "Not unlocked yet", groups: pick((s) => !status.mine.includes(s)) },
    ] as Section[]).filter((x) => x.groups.length);
  }, [notes, q, status]);
  const price = status?.price ?? 500;

  function unlock(course: string, locked: "course" | "pro") {
    onClose();
    showLocked({ locked, course });
  }

  const opt = "w-full flex items-center gap-3.5 py-3 px-1 text-left border-b border-outline-variant/10 last:border-0 cursor-pointer";
  const ic = "w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0";

  return (
    <div className="lm-kb-sheet fixed inset-0 z-[60] flex items-end md:items-center justify-center" role="dialog" aria-label="Add a document">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="lm-kb-panel relative w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-3xl p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:pb-5 shadow-2xl max-h-[80dvh] flex flex-col">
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
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" className="flex-1 bg-transparent outline-none text-base text-on-surface" />
            </label>
            <div className="mt-2 overflow-y-auto min-h-0 -mx-1 px-1">
              {notes === null && <p className="py-4 text-sm text-on-surface-variant flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading notes…</p>}
              {notes && sections.length === 0 && <p className="py-4 text-sm text-on-surface-variant">No notes found.</p>}
              {sections.map((sec) => (
                <div key={sec.key}>
                  <p className={`mt-4 first:mt-1 mb-1 text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${SECTION_STYLE[sec.key]}`}>
                    {sec.title}
                    {sec.chip && <span className={`normal-case tracking-normal text-[10px] font-bold px-2 py-0.5 rounded-full ${CHIP_STYLE[sec.key]}`}>{sec.chip}</span>}
                  </p>
                  {sec.groups.map((g) => {
                    const locked = sec.key === "locked";
                    const list = locked ? g.notes.slice(0, LOCKED_PREVIEW) : g.notes;
                    return (
                      <div key={g.slug}>
                        <p className="text-xs font-bold text-on-surface mt-2">{g.name}</p>
                        {list.map((n) =>
                          locked ? (
                            <button key={n.id} onClick={() => unlock(g.slug, "course")} className="w-full flex items-center gap-3 py-2.5 text-left border-b border-outline-variant/10 cursor-pointer">
                              <Lock className="w-4 h-4 text-on-surface-variant/60 shrink-0" />
                              <span className="min-w-0 block text-sm font-semibold text-on-surface-variant/60 truncate">{n.title}</span>
                            </button>
                          ) : (
                            <button key={n.id} onClick={() => (n.proLocked ? unlock(g.slug, "pro") : onNote(n))} className="w-full flex items-center gap-3 py-2.5 text-left border-b border-outline-variant/10 cursor-pointer">
                              <FileText className="w-4 h-4 text-primary shrink-0" />
                              <span className="min-w-0 flex-1 block text-sm font-semibold text-on-surface truncate">{n.title}</span>
                              {n.proLocked && (
                                <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-extrabold rounded-full px-2 py-0.5 bg-amber-500/15 text-amber-700">
                                  <Lock className="w-2.5 h-2.5" /> Pro
                                </span>
                              )}
                            </button>
                          )
                        )}
                        {locked && (
                          <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-outline-variant/40 bg-surface-container px-3 py-2.5 mt-1.5 mb-1">
                            <span className="min-w-0">
                              <b className="block text-sm text-on-surface truncate">{g.name}</b>
                              <span className="block text-[11px] text-on-surface-variant">
                                {g.notes.length > LOCKED_PREVIEW ? `${g.notes.length} notes · ` : ""}Topics 1 to {FREE_TOPICS} for this session
                              </span>
                            </span>
                            <button onClick={() => unlock(g.slug, "course")} className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-primary text-on-primary text-xs font-bold px-3.5 py-2 cursor-pointer">
                              <Lock className="w-3.5 h-3.5" /> Unlock ₦{price.toLocaleString()}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <button onClick={() => setPicking(false)} className="mt-3 text-sm font-semibold text-primary self-start cursor-pointer">← Back</button>
          </div>
        )}
      </div>
    </div>
  );
}
