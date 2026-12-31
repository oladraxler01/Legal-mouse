"use client";

import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { createClient } from "@/lib/supabase";

type Ann = { id: string | number; title: string; message: string; created_at: string };
const KEY = "lm-dismissed-announcements";

function dismissed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

/** Shows the newest admin announcement as a floating card until the student closes it. */
export default function AnnouncementPopup() {
  const [list, setList] = useState<Ann[]>([]);

  useEffect(() => {
    createClient()
      .from("announcements")
      .select("id, title, message, created_at")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => {
        const gone = dismissed();
        setList(((data || []) as Ann[]).filter((a) => !gone.includes(String(a.id))));
      });
  }, []);

  const a = list[0];
  if (!a) return null;

  function close() {
    localStorage.setItem(KEY, JSON.stringify([...dismissed(), String(a.id)].slice(-50)));
    setList((l) => l.slice(1));
  }

  return (
    <div role="dialog" aria-label="Announcement" className="fixed z-[70] left-3 right-3 top-[calc(0.75rem+env(safe-area-inset-top))] md:top-auto md:left-auto md:right-6 md:bottom-6 md:w-96">
      <div className="rounded-2xl bg-surface-container-lowest shadow-2xl shadow-primary/20 border border-primary/20 p-4">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <Megaphone className="w-4 h-4" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">Announcement</p>
            <p className="font-bold text-on-surface leading-snug mt-0.5">{a.title}</p>
            <p className="text-sm text-on-surface-variant mt-1 whitespace-pre-line max-h-48 overflow-y-auto">{a.message}</p>
          </div>
          <button onClick={close} aria-label="Close announcement" className="p-1.5 -m-1 rounded-full text-on-surface-variant hover:bg-surface-container">
            <X className="w-4 h-4" />
          </button>
        </div>
        <button onClick={close} className="mt-3 w-full rounded-xl bg-primary py-2.5 text-sm font-bold text-white">
          Got it{list.length > 1 ? ` (${list.length - 1} more)` : ""}
        </button>
      </div>
    </div>
  );
}
