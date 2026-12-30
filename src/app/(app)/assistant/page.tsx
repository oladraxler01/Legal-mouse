"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  BookOpen,
  FileText,
  History,
  Loader2,
  MoreHorizontal,
  Paperclip,
  Upload,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import SimpleMarkdown from "@/components/assistant/SimpleMarkdown";
import AttachSheet from "@/components/assistant/AttachSheet";
import UsageMeter from "@/components/pro/UsageMeter";
import { bumpUsage, handleLimit } from "@/lib/proClient";
import { MAX_DOCS_PER_BRIEF, type BriefDoc, type DocSource } from "@/lib/assistantDocs";
import {
  type Brief,
  type BriefMessage,
  type CaseFile,
  createCaseFile,
  deleteBrief,
  deleteCaseFile,
  loadDocket,
  memoryFrom,
  moveBrief,
  newId,
  renameCaseFile,
  saveBrief,
} from "@/lib/assistantStore";

type Pending = { id: string; name: string; status: "reading" | "ready" | "error"; doc?: BriefDoc; error?: string };

/** "From your document · p. 9" tags under an answer. */
function SourceTags({ sources, docCount }: { sources: DocSource[]; docCount: number }) {
  const seen = new Set<string>();
  const list = sources.filter((x) => {
    const k = `${x.document}|${x.page}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const tag = "inline-flex items-center gap-1 text-[11px] font-bold text-primary bg-primary/10 rounded-full px-2.5 py-1";
  return (
    <div className="flex flex-wrap gap-1.5 mt-3" style={{ fontFamily: "var(--font-inter), system-ui" }}>
      {list.slice(0, 6).map((x, i) => {
        const where = x.page ? `p. ${x.page}` : "";
        const label =
          i === 0
            ? `From ${docCount > 1 ? x.document.replace(/\.[a-z0-9]+$/i, "") : "your document"}${where ? ` · ${where}` : ""}`
            : docCount > 1 && x.document !== list[0].document
              ? `${x.document.replace(/\.[a-z0-9]+$/i, "")}${where ? ` · ${where}` : ""}`
              : where || x.document;
        return (
          <span key={i} className={tag}>
            <BookOpen className="w-3 h-3 shrink-0" /> <span className="truncate max-w-[14rem]">{label}</span>
          </span>
        );
      })}
    </div>
  );
}

function docMeta(d: BriefDoc) {
  const kind = d.pages ? `${d.pages} page${d.pages === 1 ? "" : "s"}` : /\.docx$/i.test(d.name) ? "Word document" : "Document";
  return d.truncated ? `${kind} · long, the AI reads the first part` : kind;
}

const SUGGESTIONS = [
  "Explain promissory estoppel",
  "Is the neighbour principle still applied in Nigeria?",
  "Difference between murder and manslaughter under the Criminal Code",
];

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / 86400000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return "This week";
  if (diff < 31) return "This month";
  return "Older";
}

export default function AssistantPage() {
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [files, setFiles] = useState<CaseFile[]>([]);
  const [storage, setStorage] = useState<"cloud" | "local" | null>(null);
  const [currentId, setCurrentId] = useState<string>(() => newId());
  const [input, setInput] = useState("");
  const boxRef = useRef<HTMLTextAreaElement>(null);
  // Grow the message box with the text (up to about 6 lines, then it scrolls).
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [openFiles, setOpenFiles] = useState<Record<string, boolean>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  // Documents being added to the next message.
  const [pending, setPending] = useState<Pending[]>([]);
  const [attachOpen, setAttachOpen] = useState(false);
  const [dropping, setDropping] = useState(false);
  const dragDepth = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadDocket().then((d) => {
      setBriefs(d.briefs);
      setFiles(d.files);
      setStorage(d.mode);
    });
  }, []);

  const current = briefs.find((b) => b.id === currentId);
  const messages: BriefMessage[] = useMemo(() => current?.messages || [], [current]);

  // Scroll only the chat list (scrolling the whole page moves the app around on phones).
  useEffect(() => {
    const el = messagesEndRef.current?.parentElement;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, isLoading]);

  // When the keyboard opens or closes, keep the latest message in view.
  useEffect(() => {
    const keep = () => {
      const el = messagesEndRef.current?.parentElement;
      if (el) el.scrollTop = el.scrollHeight;
    };
    window.addEventListener("lm-keyboard", keep);
    return () => window.removeEventListener("lm-keyboard", keep);
  }, []);

  function upsertLocal(b: Brief) {
    setBriefs((prev) => [b, ...prev.filter((x) => x.id !== b.id)]);
  }

  const attachedCount = messages.filter((m) => m.role === "document").length;
  const slotsLeft = Math.max(0, MAX_DOCS_PER_BRIEF - attachedCount - pending.filter((p) => p.status !== "error").length);
  const reading = pending.some((p) => p.status === "reading");
  const readyDocs = pending.filter((p) => p.status === "ready" && p.doc);

  async function readDocument(id: string, req: Promise<Response>) {
    try {
      const res = await req;
      const data = await res.json().catch(() => ({}));
      if (handleLimit(res, data)) {
        setPending((prev) => prev.filter((p) => p.id !== id));
        return;
      }
      if (res.ok) bumpUsage("documents");
      setPending((prev) =>
        prev.map((p) =>
          p.id !== id ? p : res.ok && data.text
            ? { ...p, status: "ready", name: data.name || p.name, doc: { name: data.name || p.name, pages: data.pages ?? null, text: data.text, truncated: !!data.truncated } }
            : { ...p, status: "error", error: data.error || "Couldn't read that document." }
        )
      );
    } catch {
      setPending((prev) => prev.map((p) => (p.id === id ? { ...p, status: "error", error: "Couldn't upload. Check your connection." } : p)));
    }
  }

  function addFiles(list: FileList | File[] | null) {
    setAttachOpen(false);
    const files = Array.from(list || []);
    if (!files.length) return;
    const take = files.slice(0, slotsLeft);
    if (files.length > take.length) alert(`A brief can hold ${MAX_DOCS_PER_BRIEF} documents. Start a new brief for more.`);
    for (const file of take) {
      const id = newId();
      const name = file.name || "Photo";
      if (file.size > 15 * 1024 * 1024) {
        setPending((prev) => [...prev, { id, name, status: "error", error: "Larger than 15 MB." }]);
        continue;
      }
      setPending((prev) => [...prev, { id, name, status: "reading" }]);
      const form = new FormData();
      form.append("file", file);
      void readDocument(id, fetch("/api/assistant/document", { method: "POST", body: form }));
    }
  }

  function addNote(note: { id: string; title: string }) {
    setAttachOpen(false);
    if (slotsLeft <= 0) return;
    const id = newId();
    setPending((prev) => [...prev, { id, name: note.title, status: "reading" }]);
    void readDocument(
      id,
      fetch("/api/assistant/document", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ noteId: note.id }) })
    );
  }

  async function send(raw: string) {
    const text = raw.trim() || (readyDocs.length ? "Summarise this document and pick out the key points." : "");
    if (!text || isLoading || reading) return;
    const now = new Date().toISOString();
    const base: Brief = current || {
      id: currentId,
      title: (raw.trim() || readyDocs[0]?.name || text).slice(0, 48),
      folder_id: null,
      messages: [],
      updated_at: now,
    };
    const docMsgs: BriefMessage[] = readyDocs.map((p) => ({ id: newId(), role: "document", text: p.doc!.name, doc: p.doc }));
    setPending((prev) => prev.filter((p) => p.status === "error"));
    const userMsg: BriefMessage = { id: newId(), role: "user", text };
    const withUser: Brief = { ...base, messages: [...base.messages, ...docMsgs, userMsg], updated_at: now };
    upsertLocal(withUser);
    setIsLoading(true);

    let reply: BriefMessage;
    let title = withUser.title;
    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: withUser.messages.filter((m) => m.role !== "document").map((m) => ({ role: m.role, text: m.text })),
          memory: memoryFrom(briefs, withUser.id),
          documents: withUser.messages.filter((m) => m.role === "document" && m.doc).map((m) => ({ name: m.doc!.name, pages: m.doc!.pages, text: m.doc!.text })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (handleLimit(res, data)) {
        // Not answered: take the question back off the screen and put it in the box again.
        setBriefs((prev) => (base.messages.length ? prev.map((b) => (b.id === base.id ? base : b)) : prev.filter((b) => b.id !== base.id)));
        setPending((prev) => [...prev, ...readyDocs]);
        setInput(raw);
        setIsLoading(false);
        return;
      }
      if (res.ok) bumpUsage("assistant");
      if (res.ok && data.reply) {
        const sources: DocSource[] = Array.isArray(data.sources)
          ? data.sources
              .filter((x: { document?: unknown; page?: unknown }) => typeof x?.document === "string")
              .map((x: { document: string; page?: number }) => ({ document: x.document, page: x.page && x.page > 0 ? x.page : null }))
          : [];
        reply = { id: newId(), role: "assistant", text: data.reply, recalled: data.recalled || undefined, sources: sources.length ? sources : undefined };
        if (base.messages.length === 0 && data.title) title = String(data.title).slice(0, 60);
      } else {
        reply = { id: newId(), role: "assistant", text: data.error || "Sorry, I couldn't answer just now. Please try again." };
      }
    } catch {
      reply = { id: newId(), role: "assistant", text: "I couldn't reach the server. Check your connection and try again." };
    }

    const done: Brief = { ...withUser, title, messages: [...withUser.messages, reply], updated_at: new Date().toISOString() };
    upsertLocal(done);
    setIsLoading(false);
    void saveBrief(done);
  }

  function startNew() {
    setCurrentId(newId());
    setInput("");
    setPending([]);
    setDrawerOpen(false);
  }

  function openBrief(id: string) {
    setCurrentId(id);
    setPending([]);
    setDrawerOpen(false);
  }

  async function removeBrief(id: string) {
    if (!confirm("Delete this brief?")) return;
    setBriefs((prev) => prev.filter((b) => b.id !== id));
    if (id === currentId) setCurrentId(newId());
    await deleteBrief(id);
  }

  async function move(id: string, folderId: string | null) {
    setBriefs((prev) => prev.map((b) => (b.id === id ? { ...b, folder_id: folderId } : b)));
    if (folderId) setOpenFiles((o) => ({ ...o, [folderId]: true }));
    await moveBrief(id, folderId);
  }

  async function newFile() {
    const name = prompt("Name your case file (e.g. Contract Revision, Moot Prep):")?.trim();
    if (!name) return;
    try {
      const f = await createCaseFile(name);
      setFiles((prev) => [...prev, f]);
      setOpenFiles((o) => ({ ...o, [f.id]: true }));
    } catch (e) {
      alert(`Couldn't create the case file: ${e instanceof Error ? e.message : e}`);
    }
  }

  async function renameFile(f: CaseFile) {
    setMenuFor(null);
    const name = prompt("Rename case file:", f.name)?.trim();
    if (!name || name === f.name) return;
    setFiles((prev) => prev.map((x) => (x.id === f.id ? { ...x, name } : x)));
    await renameCaseFile(f.id, name);
  }

  async function removeFile(f: CaseFile) {
    setMenuFor(null);
    if (!confirm(`Delete the case file "${f.name}"? Its briefs move back to your Docket.`)) return;
    setFiles((prev) => prev.filter((x) => x.id !== f.id));
    setBriefs((prev) => prev.map((b) => (b.folder_id === f.id ? { ...b, folder_id: null } : b)));
    await deleteCaseFile(f.id);
  }

  const q = search.trim().toLowerCase();
  const visible = briefs.filter(
    (b) => !q || b.title.toLowerCase().includes(q) || b.messages.some((m) => m.text.toLowerCase().includes(q))
  );
  const unfiled = visible.filter((b) => !b.folder_id || !files.some((f) => f.id === b.folder_id));
  const groups: [string, Brief[]][] = [];
  for (const b of unfiled) {
    const label = dayLabel(b.updated_at);
    const g = groups.find(([l]) => l === label);
    if (g) g[1].push(b);
    else groups.push([label, [b]]);
  }

  const dropProps = (target: string | null) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!dragId) return;
      e.preventDefault();
      setDropTarget(target ?? "docket");
    },
    onDragLeave: () => setDropTarget((t) => (t === (target ?? "docket") ? null : t)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      if (dragId) void move(dragId, target);
      setDragId(null);
      setDropTarget(null);
    },
  });

  const briefRow = (b: Brief, indent = false) => (
    <div
      key={b.id}
      draggable
      onDragStart={(e) => {
        setDragId(b.id);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", b.id);
      }}
      onDragEnd={() => {
        setDragId(null);
        setDropTarget(null);
      }}
      className={`group flex items-center gap-2 rounded-lg pr-1 ${indent ? "pl-8" : "pl-2.5"} ${
        b.id === currentId ? "bg-surface-container-high text-on-surface" : "text-on-surface-variant hover:bg-surface-container"
      } ${dragId === b.id ? "opacity-40" : ""}`}
    >
      <button onClick={() => openBrief(b.id)} className="flex-1 min-w-0 text-left py-2 text-[13px] truncate">
        {b.title}
      </button>
      <button
        onClick={() => removeBrief(b.id)}
        aria-label={`Delete ${b.title}`}
        className="p-1 rounded opacity-0 group-hover:opacity-100 focus:opacity-100 text-on-surface-variant/60 hover:text-red-600"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  const docket = (
    <div className="flex flex-col gap-4 h-full">
      <button onClick={startNew} className="flex items-center justify-center gap-2 bg-primary text-white rounded-xl py-3 font-bold text-sm shadow-lg shadow-primary/20">
        <Plus className="w-4 h-4" /> New brief
      </button>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search your docket..."
        className="bg-surface-container border border-outline-variant/10 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-primary/40 text-on-surface"
      />

      <div className="flex-1 overflow-y-auto -mx-1 px-1 space-y-5 no-scrollbar">
        <section>
          <div className="flex items-center justify-between px-1.5 mb-1.5">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-on-surface-variant/70">Case files</span>
            <button onClick={newFile} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              <FolderPlus className="w-3.5 h-3.5" /> New file
            </button>
          </div>
          {files.length === 0 && (
            <p className="px-1.5 text-xs text-on-surface-variant/60 leading-relaxed">
              Make a case file, then drag briefs into it to keep a topic together.
            </p>
          )}
          {files.map((f) => {
            const inside = visible.filter((b) => b.folder_id === f.id);
            const open = !!openFiles[f.id] || (!!q && inside.length > 0);
            return (
              <div key={f.id} className="relative">
                <div
                  {...dropProps(f.id)}
                  className={`flex items-center gap-2 rounded-lg px-2 py-2 text-[13.5px] font-semibold text-on-surface ${
                    dropTarget === f.id ? "bg-primary/10 outline outline-[1.5px] outline-dashed outline-primary" : "hover:bg-surface-container"
                  }`}
                >
                  <button onClick={() => setOpenFiles((o) => ({ ...o, [f.id]: !open }))} className="flex items-center gap-2 flex-1 min-w-0 text-left">
                    {open ? <ChevronDown className="w-3.5 h-3.5 shrink-0 text-on-surface-variant" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0 text-on-surface-variant" />}
                    {open || dropTarget === f.id ? <FolderOpen className="w-4 h-4 shrink-0 text-primary" /> : <Folder className="w-4 h-4 shrink-0 text-primary" />}
                    <span className="truncate">{f.name}</span>
                  </button>
                  <span className="text-xs font-medium text-on-surface-variant/60">{inside.length}</span>
                  <button onClick={() => setMenuFor(menuFor === f.id ? null : f.id)} aria-label={`Options for ${f.name}`} className="p-0.5 rounded text-on-surface-variant/60 hover:text-on-surface">
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
                {menuFor === f.id && (
                  <div className="absolute right-0 top-9 z-30 bg-surface-container-high border border-outline-variant/20 rounded-xl shadow-xl py-1 w-36 text-sm">
                    <button onClick={() => renameFile(f)} className="w-full text-left px-3 py-2 hover:bg-surface-container-highest text-on-surface">Rename</button>
                    <button onClick={() => removeFile(f)} className="w-full text-left px-3 py-2 hover:bg-surface-container-highest text-red-600">Delete</button>
                  </div>
                )}
                {open && (
                  <div className="mt-0.5">
                    {inside.length === 0 ? (
                      <p className="pl-8 py-1.5 text-xs text-on-surface-variant/50">Empty. Drag a brief here.</p>
                    ) : (
                      inside.map((b) => briefRow(b, true))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section
          {...dropProps(null)}
          className={`rounded-xl ${dropTarget === "docket" ? "outline outline-[1.5px] outline-dashed outline-primary bg-primary/5" : ""}`}
        >
          <div className="px-1.5 mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-on-surface-variant/70">Docket</div>
          {briefs.length === 0 && (
            <p className="px-1.5 text-xs text-on-surface-variant/60 leading-relaxed">Your past chats will be saved here.</p>
          )}
          {q && unfiled.length === 0 && briefs.length > 0 && <p className="px-1.5 text-xs text-on-surface-variant/60">No briefs match.</p>}
          {groups.map(([label, list]) => (
            <div key={label} className="mb-2">
              <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-semibold text-on-surface-variant/50">{label}</p>
              {list.map((b) => briefRow(b))}
            </div>
          ))}
        </section>
      </div>
      {storage === "local" && (
        <p className="text-[11px] text-on-surface-variant/50 leading-snug px-1">Saved on this device for now.</p>
      )}
    </div>
  );

  return (
    <div className="flex h-full bg-surface overflow-hidden">
      {/* Docket sidebar (large screens) */}
      <aside className="hidden lg:flex w-72 shrink-0 flex-col border-r border-outline-variant/10 bg-surface-container-lowest p-4">{docket}</aside>

      {/* Docket drawer (phones and tablets) */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[85%] max-w-xs bg-surface-container-lowest p-4 pt-5 shadow-2xl flex flex-col">
            <button onClick={() => setDrawerOpen(false)} aria-label="Close docket" className="self-end mb-2 p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant">
              <X className="w-5 h-5" />
            </button>
            <div className="flex-1 min-h-0">{docket}</div>
          </div>
        </div>
      )}

      <div
        className="relative flex-1 flex flex-col min-w-0"
        onDragEnter={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          dragDepth.current += 1;
          setDropping(true);
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (!dragDepth.current) setDropping(false);
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          dragDepth.current = 0;
          setDropping(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        {dropping && (
          <div className="pointer-events-none absolute inset-3 z-40 rounded-3xl border-[2.5px] border-dashed border-primary bg-primary/10 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-primary">
            <Upload className="w-9 h-9" />
            <b className="font-headline text-lg">{slotsLeft ? "Drop your document here" : "This brief already has 3 documents"}</b>
            <span className="text-sm">PDF, Word, text or an image</span>
          </div>
        )}
        {/* Header */}
        <header className="h-16 md:h-20 flex items-center justify-between gap-2 md:gap-3 px-2 md:px-6 bg-surface-container border-b border-outline-variant/10 shrink-0 z-10">
          <div className="flex items-center gap-1 md:gap-3 min-w-0 flex-1">
            <Link href="/dashboard" className="p-2 hover:bg-surface-container-high rounded-full transition-colors text-on-surface-variant md:hidden" aria-label="Back">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <button onClick={() => setDrawerOpen(true)} className="lg:hidden p-2 rounded-full hover:bg-surface-container-high text-on-surface-variant" aria-label="Open your docket">
              <History className="w-5 h-5" />
            </button>
            <div className="w-10 h-10 rounded-xl bg-primary hidden sm:flex items-center justify-center text-white shadow-lg shadow-primary/20 shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="font-headline font-bold text-base md:text-xl leading-tight text-on-surface truncate">
                {current ? current.title : "AI Legal Assistant"}
              </h1>
              <p className="text-[10px] text-on-surface-variant/60 font-bold uppercase tracking-widest truncate">Ask anything about law</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {current && (
              <label className="relative inline-flex items-center justify-center gap-1.5 bg-surface-container-low border border-outline-variant/20 rounded-full w-10 h-10 sm:w-auto sm:h-auto sm:pl-3 sm:pr-2 sm:py-1.5 text-xs font-semibold text-on-surface-variant" title="Move to case file">
                <Folder className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-primary" />
                <select
                  value={current.folder_id && files.some((f) => f.id === current.folder_id) ? current.folder_id : ""}
                  onChange={(e) => move(current.id, e.target.value || null)}
                  className="absolute inset-0 opacity-0 sm:static sm:opacity-100 bg-transparent outline-none pr-1 max-w-[9rem] text-on-surface cursor-pointer"
                  aria-label="Move this brief to a case file"
                >
                  <option value="">{files.length ? "Move to case file" : "No case files yet"}</option>
                  {files.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </label>
            )}
            <button onClick={startNew} className="lg:hidden w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center" aria-label="New brief">
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-5 md:p-6 space-y-6 md:space-y-8 no-scrollbar bg-surface">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center min-h-full text-center max-w-md mx-auto space-y-5 md:space-y-6 animate-in fade-in zoom-in duration-700">
              <div className="w-20 h-20 md:w-24 md:h-24 rounded-[2.5rem] bg-surface-container-low border border-outline-variant/5 flex items-center justify-center shadow-inner relative">
                <Sparkles className="w-10 h-10 text-primary opacity-40" />
                <div className="absolute inset-0 bg-primary/5 rounded-[2.5rem] animate-pulse" />
              </div>
              <div>
                <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface mb-3">New brief</h2>
                <p className="text-on-surface-variant/70 font-body leading-relaxed">
                  Ask about a case, a statute or a problem question. I remember your earlier briefs, so you can say
                  &ldquo;continue where we stopped&rdquo;.
                </p>
              </div>
            </div>
          )}

          {messages.map((m) => {
            if (m.role === "document" && m.doc) {
              return (
                <div key={m.id} className="flex justify-end">
                  <div className="flex items-center gap-3 max-w-[85%] bg-surface-container-lowest border border-primary/20 rounded-2xl px-3 py-2.5 shadow-sm">
                    <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><FileText className="w-[18px] h-[18px]" /></span>
                    <span className="min-w-0">
                      <b className="block text-sm text-on-surface truncate">{m.doc.name}</b>
                      <span className="block text-[11px] text-on-surface-variant">{docMeta(m.doc)}</span>
                    </span>
                  </div>
                </div>
              );
            }
            const isUser = m.role === "user";
            return (
              <div key={m.id} className={`flex flex-col ${isUser ? "items-end" : "items-start"} animate-in duration-300`}>
                {m.recalled && (
                  <span className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/10 border border-primary/20 rounded-full px-3 py-1">
                    <RotateCcw className="w-3 h-3" /> Remembering &ldquo;{m.recalled}&rdquo; from earlier
                  </span>
                )}
                <div className="flex items-center gap-3 mb-2 px-1">
                  {!isUser && (
                    <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                    </div>
                  )}
                  <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">{isUser ? "You" : "Legal Mouse AI"}</span>
                  {isUser && (
                    <div className="w-6 h-6 rounded-lg bg-surface-container-high flex items-center justify-center">
                      <User className="w-3.5 h-3.5 text-on-surface-variant/60" />
                    </div>
                  )}
                </div>
                <div
                  className={`max-w-[92%] md:max-w-[75%] min-w-0 px-4 py-3.5 md:px-6 md:py-5 rounded-2xl shadow-sm [overflow-wrap:anywhere] ${
                    isUser ? "bg-primary text-white rounded-tr-none" : "bg-surface-container-high text-on-surface rounded-tl-none border border-outline-variant/10"
                  }`}
                >
                  {isUser ? (
                    <p className="font-body text-base leading-relaxed whitespace-pre-wrap">{m.text}</p>
                  ) : (
                    <div className="text-[17px] md:text-lg leading-relaxed space-y-3" style={{ fontFamily: "var(--font-crimson)" }}>
                      <SimpleMarkdown text={m.text} />
                      {m.sources && <SourceTags sources={m.sources} docCount={attachedCount} />}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex flex-col items-start">
              <div className="flex items-center gap-3 mb-2 px-1">
                <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40 animate-pulse">Legal Mouse AI is thinking...</span>
              </div>
              <div className="bg-surface-container-high rounded-2xl rounded-tl-none border border-outline-variant/10 p-6 shadow-sm">
                <div className="flex items-center gap-1 py-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="w-2.5 h-2.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="w-2.5 h-2.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="shrink-0 px-3 pt-2 pb-3 md:p-6 md:pr-28 bg-surface border-t border-outline-variant/10 md:border-0">
          <div className="max-w-4xl mx-auto space-y-3 md:space-y-5">
            {messages.length === 0 && (
              <div className="lm-hide-on-kb flex gap-2.5 overflow-x-auto no-scrollbar -mx-3 px-3 md:mx-0 md:px-0 md:flex-wrap">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="shrink-0 whitespace-nowrap md:whitespace-normal bg-surface-container-low border border-outline-variant/10 px-4 py-2.5 rounded-2xl text-xs font-bold text-on-surface-variant hover:bg-surface-container-high hover:border-primary/20 hover:text-primary transition-all"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {pending.length > 0 && (
              <div className="space-y-2">
                {pending.map((p) => (
                  <div key={p.id} className={`flex items-center gap-3 rounded-2xl border px-3 py-2 bg-surface-container-lowest ${p.status === "error" ? "border-red-500/30" : "border-primary/20"}`}>
                    <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0"><FileText className="w-4 h-4" /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[13px] text-on-surface truncate">{p.name}</b>
                      <span className={`block text-[11px] ${p.status === "error" ? "text-red-600 dark:text-red-400" : "text-on-surface-variant"}`}>
                        {p.status === "reading" ? "Reading…" : p.status === "error" ? p.error : `${docMeta(p.doc!)} · ready`}
                      </span>
                    </span>
                    {p.status === "reading" ? (
                      <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                    ) : p.status === "ready" ? (
                      <span className="text-green-600 dark:text-green-400 text-sm font-bold shrink-0" aria-label="Ready">✓</span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setPending((prev) => prev.filter((x) => x.id !== p.id))}
                      aria-label={`Remove ${p.name}`}
                      className="p-1 rounded-full text-on-surface-variant hover:bg-surface-container cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <UsageMeter feature="assistant" />
            <input ref={fileRef} type="file" hidden multiple accept=".pdf,.docx,.txt,.md,application/pdf,image/*" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            <input ref={photoRef} type="file" hidden accept="image/*" capture="environment" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const t = input;
                setInput("");
                void send(t);
              }}
              className="relative"
            >
              <div className="relative min-h-[58px] md:min-h-[68px] bg-surface-container-high border border-outline-variant/10 rounded-3xl flex items-end py-2 md:py-3 pl-5 pr-2 md:px-5 gap-3 shadow-lg md:shadow-2xl focus-within:border-primary/50">
                <button
                  type="button"
                  onClick={() => (slotsLeft ? setAttachOpen(true) : alert(`A brief can hold ${MAX_DOCS_PER_BRIEF} documents. Start a new brief for more.`))}
                  aria-label="Add a document"
                  className="mb-0.5 md:mb-0 -ml-2 md:-ml-1 w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 hover:bg-primary/20 cursor-pointer"
                >
                  <Paperclip className="w-[18px] h-[18px]" />
                </button>
                <textarea
                  ref={boxRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    // Computer: Enter sends, Shift+Enter is a new line. Phone: Enter is a new line, tap Send to send.
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder={readyDocs.length ? "Ask about your document..." : "Ask a legal question..."}
                  className="flex-1 min-w-0 self-center resize-none max-h-40 overflow-y-auto py-2 leading-6 bg-transparent outline-none text-on-surface text-base font-body placeholder:text-on-surface-variant/40"
                />
                <button
                  type="submit"
                  disabled={(!input.trim() && !readyDocs.length) || isLoading || reading}
                  aria-label="Send"
                  className="w-11 h-11 bg-primary rounded-full flex items-center justify-center text-white shadow-lg shadow-primary/30 hover:scale-110 active:scale-95 disabled:opacity-30 disabled:scale-100 shrink-0"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
              {attachOpen && (
                <AttachSheet
                  slotsLeft={slotsLeft}
                  onClose={() => setAttachOpen(false)}
                  onFile={() => fileRef.current?.click()}
                  onPhoto={() => photoRef.current?.click()}
                  onNote={addNote}
                />
              )}
              <p className="lm-hide-on-kb mt-2 md:mt-3 text-center text-[9px] font-bold text-on-surface-variant/40 uppercase tracking-[0.2em] md:tracking-[0.3em]">
                AI responses are for educational purposes only
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
