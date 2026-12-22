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
  HelpCircle,
  History,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import SimpleMarkdown from "@/components/assistant/SimpleMarkdown";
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
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [openFiles, setOpenFiles] = useState<Record<string, boolean>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  async function send(text: string) {
    if (!text.trim() || isLoading) return;
    const now = new Date().toISOString();
    const base: Brief = current || { id: currentId, title: text.trim().slice(0, 48), folder_id: null, messages: [], updated_at: now };
    const userMsg: BriefMessage = { id: newId(), role: "user", text: text.trim() };
    const withUser: Brief = { ...base, messages: [...base.messages, userMsg], updated_at: now };
    upsertLocal(withUser);
    setIsLoading(true);

    let reply: BriefMessage;
    let title = withUser.title;
    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: withUser.messages.map((m) => ({ role: m.role, text: m.text })),
          memory: memoryFrom(briefs, withUser.id),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reply) {
        reply = { id: newId(), role: "assistant", text: data.reply, recalled: data.recalled || undefined };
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
    setDrawerOpen(false);
  }

  function openBrief(id: string) {
    setCurrentId(id);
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

      <div className="flex-1 flex flex-col min-w-0">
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
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const t = input;
                setInput("");
                void send(t);
              }}
              className="relative"
            >
              <div className="relative h-[58px] md:h-[68px] bg-surface-container-high border border-outline-variant/10 rounded-3xl flex items-center pl-5 pr-2 md:px-5 gap-3 shadow-lg md:shadow-2xl focus-within:border-primary/50">
                <HelpCircle className="w-5 h-5 text-on-surface-variant/30 shrink-0" />
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask a legal question..."
                  className="flex-1 min-w-0 bg-transparent outline-none text-on-surface text-base font-body placeholder:text-on-surface-variant/40"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  aria-label="Send"
                  className="w-11 h-11 bg-primary rounded-full flex items-center justify-center text-white shadow-lg shadow-primary/30 hover:scale-110 active:scale-95 disabled:opacity-30 disabled:scale-100 shrink-0"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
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
