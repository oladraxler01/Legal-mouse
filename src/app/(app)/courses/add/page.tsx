"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Search } from "lucide-react";
import { COURSES } from "@/lib/courses";
import { showLocked, useMyCourses } from "@/lib/coursesClient";
import { formatNgn } from "@/lib/proClient";
import { countLabel, useCourseCatalog } from "@/lib/useCourseCatalog";

/** Add an extra course (carryovers) for this session: ₦500 each. */
export default function AddCoursePage() {
  const status = useMyCourses();
  const counts = useCourseCatalog();
  const [q, setQ] = useState("");
  const mine = useMemo(() => new Set(status?.mine || []), [status]);
  const list = COURSES.filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="min-h-screen bg-surface text-on-surface px-5 py-6 md:p-12 pb-32">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center gap-3 mb-2">
          <Link href="/notes" aria-label="Back" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="font-headline font-extrabold text-2xl">Add a course</h1>
        </div>
        <p className="text-sm text-on-surface-variant mb-5">
          For carryovers and extra courses. {formatNgn(status?.price ?? 500)} each, until your school&apos;s new session.
        </p>

        <label className="flex items-center gap-2.5 bg-surface-container-lowest border border-outline-variant/40 rounded-2xl px-4 h-12 mb-3">
          <Search className="w-4 h-4 text-on-surface-variant/60" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search courses" className="flex-1 bg-transparent outline-none text-sm placeholder:text-on-surface-variant/60" />
        </label>

        <div className="space-y-2">
          {list.map((c) => {
            const have = mine.has(c.slug);
            const n = counts?.[c.slug];
            return (
              <button
                key={c.slug}
                disabled={have}
                onClick={() => showLocked({ locked: "course", course: c.slug })}
                className="w-full flex items-center gap-3 text-left rounded-2xl px-4 py-3 border-[1.5px] border-outline-variant/30 bg-surface-container-lowest cursor-pointer disabled:cursor-default"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold">{c.name}</span>
                  <span className="block text-[11px] text-on-surface-variant">{countLabel(n) || "Notes soon"}</span>
                </span>
                {have ? (
                  <span className="flex items-center gap-1 text-[11px] font-bold text-green-700 bg-green-100 px-2 py-1 rounded-full"><Check className="w-3 h-3" /> Yours</span>
                ) : (
                  <span className="flex items-center gap-1 text-xs font-bold text-primary">{formatNgn(status?.price ?? 500)} <ChevronRight className="w-4 h-4" /></span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
