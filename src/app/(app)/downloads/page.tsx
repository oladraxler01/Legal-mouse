"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, CircleCheck, FileText, HardDrive, MoreVertical, Scale, Search, Trash2, WifiOff } from "lucide-react";
import { OFFLINE_EVENT, currentOwner, formatSize, listOffline, removeOffline, type OfflineFile, type OfflineKind } from "@/lib/offlineFiles";
import { useProStatus } from "@/lib/proClient";
import OfflineViewer from "@/components/offline/OfflineViewer";

const KINDS: { id: "all" | OfflineKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "note", label: "Notes" },
  { id: "case", label: "Cases" },
  { id: "statute", label: "Statutes" },
];
const ICON = { note: BookOpen, case: Scale, statute: FileText, dictionary: BookOpen };

export default function DownloadsPage() {
  const [files, setFiles] = useState<OfflineFile[] | null>(null);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | OfflineKind>("all");
  const [open, setOpen] = useState<OfflineFile | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const pro = useProStatus();

  const load = useCallback(async () => {
    const owner = await currentOwner().catch(() => null);
    setFiles(owner ? await listOffline(owner).catch(() => []) : []);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setOnline(navigator.onLine);
      void load();
      // Load the Word and PDF readers while online, so they are kept for opening files offline.
      if (navigator.onLine) void Promise.all([import("mammoth"), import("unpdf"), import("unpdf/pdfjs")]).catch(() => {});
    }, 0);
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    window.addEventListener(OFFLINE_EVENT, load);
    return () => {
      clearTimeout(t);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
      window.removeEventListener(OFFLINE_EVENT, load);
    };
  }, [load]);

  const all = useMemo(() => files || [], [files]);
  const count = (k: "all" | OfflineKind) => (k === "all" ? all.length : all.filter((f) => f.kind === k || (k === "statute" && f.kind === "dictionary")).length);
  const shown = all.filter(
    (f) =>
      (kind === "all" || f.kind === kind || (kind === "statute" && f.kind === "dictionary")) &&
      (!q.trim() || `${f.title} ${f.detail || ""}`.toLowerCase().includes(q.trim().toLowerCase()))
  );
  const total = all.reduce((t, f) => t + f.size, 0);
  const used = pro?.usage?.downloads?.used;
  const limit = pro?.usage?.downloads?.limit;

  return (
    <div className="min-h-screen bg-surface text-on-surface px-5 py-6 md:p-12 pb-32">
      <div className="max-w-2xl">
        <h1 className="font-headline font-extrabold text-3xl md:text-4xl">My Downloads</h1>
        <p className="text-sm text-on-surface-variant mt-1.5">Saved inside Legal Mouse. They open even with no data.</p>

        {!online && (
          <div className="mt-4 flex items-center gap-3 bg-[#1b1b1b] text-white rounded-2xl px-4 py-3 text-sm">
            <WifiOff className="w-5 h-5 shrink-0" /> You&apos;re offline. Your downloads still open.
          </div>
        )}

        {all.length > 0 && (
          <div className="mt-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-green-100 text-green-800">
              <HardDrive className="w-3.5 h-3.5" /> {all.length} {all.length === 1 ? "file" : "files"} · {formatSize(total)} on this phone
            </span>
          </div>
        )}

        {online && !pro?.pro && typeof used === "number" && typeof limit === "number" && (
          <div className="mt-3 bg-surface-container-lowest border border-outline-variant/20 rounded-2xl px-4 py-3 text-xs text-on-surface-variant">
            <div className="flex justify-between">
              <span>Downloads this week</span>
              <b className="text-on-surface">{Math.min(used, limit)} of {limit}</b>
            </div>
            <div className="h-1.5 rounded-full bg-surface-container mt-2 overflow-hidden">
              <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
            </div>
          </div>
        )}

        <label className="mt-4 flex items-center gap-2.5 bg-surface-container-lowest border border-outline-variant/30 rounded-2xl px-4 h-12">
          <Search className="w-4 h-4 text-on-surface-variant/60" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search my downloads" className="flex-1 bg-transparent outline-none text-sm placeholder:text-on-surface-variant/60" />
        </label>

        <div className="flex gap-2 overflow-x-auto py-3 [scrollbar-width:none]">
          {KINDS.map((k) => (
            <button
              key={k.id}
              onClick={() => setKind(k.id)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer ${kind === k.id ? "bg-primary text-on-primary border-primary" : "bg-surface-container-lowest border-outline-variant/30"}`}
            >
              {k.label} {files ? count(k.id) : ""}
            </button>
          ))}
        </div>

        {files === null && [1, 2, 3].map((n) => <div key={n} className="h-16 rounded-2xl bg-surface-container animate-pulse mb-2" />)}

        {files && all.length === 0 && (
          <div className="text-center py-16 text-on-surface-variant">
            <HardDrive className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-serif italic text-lg">Nothing saved yet.</p>
            <p className="text-sm mt-1 max-w-xs mx-auto">Open a note, case or statute and tap <b>Save offline</b>. It will appear here, ready for when you have no data.</p>
            <Link href="/notes" className="inline-flex mt-5 px-5 h-11 items-center rounded-2xl bg-primary text-on-primary font-bold text-sm">Go to my notes</Link>
          </div>
        )}

        {files && all.length > 0 && shown.length === 0 && <p className="text-center py-10 text-on-surface-variant text-sm">Nothing matches your search.</p>}

        <div className="space-y-2">
          {shown.map((f) => {
            const Icon = ICON[f.kind] || FileText;
            return (
              <div key={f.key} className="relative flex items-center gap-3 bg-surface-container-lowest border border-outline-variant/20 rounded-2xl px-3 py-2.5">
                <button onClick={() => setOpen(f)} className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer">
                  <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-snug truncate">{f.title}</span>
                    <span className="block text-[11px] text-on-surface-variant truncate">{[f.detail, formatSize(f.size)].filter(Boolean).join(" · ")}</span>
                  </span>
                </button>
                <CircleCheck className="w-5 h-5 text-green-700 shrink-0" aria-label="Saved on this phone" />
                <button onClick={() => setMenu(menu === f.key ? null : f.key)} aria-label="More" className="w-8 h-8 flex items-center justify-center text-on-surface-variant cursor-pointer">
                  <MoreVertical className="w-4 h-4" />
                </button>
                {menu === f.key && (
                  <button
                    onClick={() => {
                      setMenu(null);
                      void removeOffline(f.key);
                    }}
                    className="absolute right-3 top-full -mt-1 z-10 flex items-center gap-2 bg-surface-container-highest shadow-xl rounded-xl px-4 py-2.5 text-sm font-semibold text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Remove from this phone
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {open && <OfflineViewer file={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
