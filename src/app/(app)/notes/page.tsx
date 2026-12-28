"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Book, Folder, Lock, Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase";
import DocumentViewerModal from "@/components/modals/DocumentViewerModal";
import { allNoteTags } from "@/lib/noteFolders";
import { COURSES, EMPLOYMENT_SLUG, FREE_TOPICS, courseForNoteTag } from "@/lib/courses";
import { showLocked, useMyCourses } from "@/lib/coursesClient";

interface NoteItem {
  id: string;
  title: string;
  summary: string;
  file_url: string | null;
}

export default function NotesPage() {
  const courses = useMyCourses();
  const [byCourse, setByCourse] = useState<Record<string, NoteItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeViewerDoc, setActiveViewerDoc] = useState<{ title: string; fileUrl: string; detail?: string } | null>(null);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const [{ data: notes, error }, { data: employment }] = await Promise.all([
        supabase
          .from("notes")
          .select("id, title, summary, core_content, file_url, course_tag, created_at")
          .in("course_tag", allNoteTags())
          .order("created_at", { ascending: true })
          .order("id", { ascending: true }),
        supabase.from("employment_notes").select("id, title, summary, file_url, topic_order").order("topic_order", { ascending: true }).order("id", { ascending: true }),
      ]);
      if (error) console.error("Failed to load notes:", error);
      const grouped: Record<string, NoteItem[]> = {};
      (notes || []).forEach((n: { id: string; title: string; summary: string | null; core_content: string | null; file_url: string | null; course_tag: string }) => {
        const slug = courseForNoteTag(n.course_tag);
        if (slug) (grouped[slug] ||= []).push({ id: n.id, title: n.title, summary: n.summary || n.core_content || "", file_url: n.file_url });
      });
      grouped[EMPLOYMENT_SLUG] = ((employment || []) as NoteItem[]).map((n) => ({ ...n, summary: n.summary || "" }));
      setByCourse(grouped);
      setLoading(false);
    }
    load();
  }, []);

  // Until course selection is switched on, every course with notes shows and nothing is locked.
  const restricted = !!courses?.enabled;
  const tabs = useMemo(() => {
    if (restricted) return COURSES.filter((c) => courses!.mine.includes(c.slug));
    return COURSES.filter((c) => (byCourse[c.slug] || []).length > 0);
  }, [restricted, courses, byCourse]);
  const current = tabs.find((t) => t.slug === active) || tabs.find((t) => (byCourse[t.slug] || []).length > 0) || tabs[0];
  const notes = current ? byCourse[current.slug] || [] : [];
  const proOn = !!courses?.pro;

  const q = searchQuery.trim().toLowerCase();
  const shown = notes.map((n, i) => ({ ...n, number: i + 1 })).filter((n) => !q || n.title.toLowerCase().includes(q));

  const open = (n: NoteItem & { number: number }) => {
    if (restricted && n.number > FREE_TOPICS && !proOn) return showLocked({ locked: "pro", course: current!.slug });
    if (n.file_url) setActiveViewerDoc({ title: n.title, fileUrl: n.file_url, detail: `${current!.name} · Topic ${n.number}` });
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface p-5 md:p-12 pb-40 transition-colors duration-300">
      <header className="mb-6">
        <h1 className="font-serif text-4xl md:text-5xl font-bold tracking-tight mb-2 text-on-surface">Summary Notes</h1>
        <p className="font-body text-on-surface-variant text-base md:text-lg">
          {restricted ? "Your courses this session" : "Course notes, organised by subject"}
        </p>
      </header>

      {/* Course tabs */}
      <div data-tour="course-tabs" className="-mx-5 md:mx-0 px-5 md:px-0 flex gap-2 overflow-x-auto pb-3 mb-4 [scrollbar-width:none]">
        {tabs.map((t) => (
          <button
            key={t.slug}
            ref={current?.slug === t.slug ? (el) => el?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined}
            onClick={() => setActive(t.slug)}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold border transition-colors cursor-pointer ${
              current?.slug === t.slug ? "bg-primary text-on-primary border-primary" : "bg-surface-container-lowest text-on-surface border-outline-variant/30"
            }`}
          >
            {t.name}
          </button>
        ))}
        {restricted && (
          <Link href="/courses/add" data-tour="add-course" className="shrink-0 flex items-center gap-1 px-4 py-2 rounded-full text-sm font-semibold text-primary border border-dashed border-primary/60">
            <Plus className="w-4 h-4" /> Add course
          </Link>
        )}
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant/50" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={current ? `Search ${current.name}` : "Search notes"}
          className="w-full bg-surface-container border border-outline-variant/10 rounded-2xl py-3.5 pl-11 pr-4 text-sm font-label focus:border-primary/50 outline-none text-on-surface placeholder:text-on-surface-variant/50"
        />
      </div>

      {current && (
        <p className="text-[11px] font-bold tracking-wider uppercase text-on-surface-variant mb-3">
          {current.name} · {notes.length} {notes.length === 1 ? "topic" : "topics"}
        </p>
      )}

      <div data-tour="topics" className="space-y-2.5 max-w-3xl">
        {loading && [1, 2, 3, 4, 5].map((n) => <div key={n} className="h-16 rounded-2xl bg-surface-container animate-pulse" />)}

        {!loading && current && notes.length === 0 && (
          <div className="text-center py-16 text-on-surface-variant">
            <Folder className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="font-serif italic text-lg">Notes for {current.name} are coming soon.</p>
            <p className="text-sm mt-1">They&apos;ll appear here as soon as the Legal Mouse team adds them.</p>
          </div>
        )}

        {!loading &&
          shown.map((n) => {
            const locked = restricted && n.number > FREE_TOPICS && !proOn;
            return (
              <button
                key={n.id}
                onClick={() => open(n)}
                className={`w-full flex items-center gap-3 text-left rounded-2xl px-4 py-3.5 border transition-colors cursor-pointer ${
                  locked ? "bg-surface-container-low border-outline-variant/10" : "bg-surface-container-lowest border-outline-variant/20 hover:border-primary/40"
                }`}
              >
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 font-headline ${locked ? "bg-surface-container text-on-surface-variant/60" : "bg-primary/10 text-primary"}`}>
                  {n.number}
                </span>
                <span className="flex-1 min-w-0">
                  <span className={`block text-sm font-semibold leading-snug ${locked ? "text-on-surface-variant" : "text-on-surface"}`}>{n.title}</span>
                  {n.summary && !locked && <span className="block text-xs text-on-surface-variant line-clamp-1 mt-0.5">{n.summary}</span>}
                </span>
                {restricted &&
                  (locked ? (
                    <span className="flex items-center gap-1 text-[10px] font-extrabold text-primary bg-primary/10 px-2 py-1 rounded-full"><Lock className="w-3 h-3" /> Pro</span>
                  ) : n.number <= FREE_TOPICS && !proOn ? (
                    <span className="text-[10px] font-bold text-green-700 bg-green-100 px-2 py-1 rounded-full">Free</span>
                  ) : null)}
              </button>
            );
          })}

        {!loading && q && shown.length === 0 && notes.length > 0 && (
          <p className="text-center py-10 text-on-surface-variant font-serif italic">No topics match your search.</p>
        )}
      </div>

      {activeViewerDoc && (
        <DocumentViewerModal
          isOpen={!!activeViewerDoc}
          onClose={() => setActiveViewerDoc(null)}
          title={activeViewerDoc.title}
          fileUrl={activeViewerDoc.fileUrl}
          detail={activeViewerDoc.detail}
          resourceType="FileText"
        />
      )}

      {/* Contribute button: sits above the mobile bottom bar */}
      <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-10 left-6 right-24 md:left-auto md:right-12 md:w-80 z-20">
        <Link
          href="/contribute"
          className="flex items-center justify-center gap-3 w-full bg-primary py-4 md:py-5 rounded-2xl text-white font-bold text-base md:text-lg shadow-2xl shadow-primary/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
        >
          <Book className="h-5 w-5" />
          Contribute Your Notes
        </Link>
      </div>
    </div>
  );
}
