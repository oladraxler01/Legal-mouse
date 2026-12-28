"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { TOAST_EVENT } from "@/lib/offlineFiles";

type Toast = { text: string; link?: { href: string; label: string }; id: number };

/** "Saved to My Downloads · Open" */
export default function SavedToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail as Omit<Toast, "id">;
      setToast({ ...d, id: Date.now() });
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 4000);
    };
    window.addEventListener(TOAST_EVENT, on);
    return () => {
      window.removeEventListener(TOAST_EVENT, on);
      clearTimeout(timer);
    };
  }, []);
  if (!toast) return null;
  return (
    <div
      key={toast.id}
      role="status"
      className="fixed left-4 right-4 md:left-auto md:right-8 md:w-96 bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-8 z-[10050] bg-[#1b1b1b] text-white rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-2xl text-sm animate-in fade-in slide-in-from-bottom-2"
    >
      <CircleCheck className="w-5 h-5 text-[#7ee2a0] shrink-0" />
      <span className="flex-1">{toast.text}</span>
      {toast.link && (
        <Link href={toast.link.href} onClick={() => setToast(null)} className="font-bold text-[#dcb8ff]">
          {toast.link.label}
        </Link>
      )}
    </div>
  );
}
