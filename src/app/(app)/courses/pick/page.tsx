"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Search } from "lucide-react";
import { COURSES, FREE_COURSES } from "@/lib/courses";
import { refreshCourses, useMyCourses } from "@/lib/coursesClient";
import { countLabel, useCourseCatalog } from "@/lib/useCourseCatalog";
import { formatNgn } from "@/lib/proClient";

/** Right after sign-in (and at each new session): pick the 5 courses you're taking. */
export default function PickCoursesPage() {
  const router = useRouter();
  const status = useMyCourses();
  const counts = useCourseCatalog();
  const [chosen, setChosen] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = useMemo(() => COURSES.filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase())), [q]);
  const left = FREE_COURSES - chosen.length;
  const full = left <= 0;

  const toggle = (slug: string) =>
    setChosen((c) => (c.includes(slug) ? c.filter((s) => s !== slug) : c.length >= FREE_COURSES ? c : [...c, slug]));

  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/courses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courses: chosen }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok && res.status !== 409) {
      setError(body.error || "Couldn't save your courses. Please try again.");
      setBusy(false);
      return;
    }
    await refreshCourses();
    router.replace("/dashboard");
  };

  // Already picked for this session: nothing to do here.
  if (status && status.enabled && !status.needsPick) {
    return (
      <div className="fixed inset-0 z-[10040] bg-surface flex items-center justify-center p-6 text-center">
        <div className="max-w-sm">
          <p className="font-headline font-extrabold text-xl text-on-surface">Your courses are set for this session</p>
          <p className="text-sm text-on-surface-variant mt-2">You can pick again when your school&apos;s new session starts. Need another course now? Add it from Summary Notes.</p>
          <button onClick={() => router.replace("/notes")} className="mt-5 w-full h-12 rounded-2xl bg-primary text-on-primary font-bold cursor-pointer">Go to my notes</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[10040] bg-surface overflow-y-auto overscroll-contain">
      <div className="max-w-lg mx-auto px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-44">
        <h1 className="font-headline font-extrabold text-2xl md:text-3xl text-on-surface leading-tight">Which courses are you taking this session?</h1>
        <p className="text-sm text-on-surface-variant mt-2">Pick {FREE_COURSES}. You&apos;ll get their notes and videos.</p>

        <div className="flex items-center gap-3 mt-5 mb-4">
          <div className="flex-1 h-2 rounded-full bg-surface-container overflow-hidden">
            <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(chosen.length / FREE_COURSES) * 100}%` }} />
          </div>
          <span className="text-xs font-bold text-primary">{chosen.length} of {FREE_COURSES}</span>
        </div>

        <label className="flex items-center gap-2.5 bg-surface-container-lowest border border-outline-variant/40 rounded-2xl px-4 h-12">
          <Search className="w-4 h-4 text-on-surface-variant/60" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search courses" className="flex-1 bg-transparent outline-none text-sm text-on-surface placeholder:text-on-surface-variant/60" />
        </label>

        <div className="mt-3 space-y-2">
          {list.map((c) => {
            const on = chosen.includes(c.slug);
            const n = counts?.[c.slug];
            const disabled = !on && full;
            return (
              <button
                key={c.slug}
                onClick={() => toggle(c.slug)}
                disabled={disabled}
                aria-pressed={on}
                className={`w-full flex items-center gap-3 text-left rounded-2xl px-4 py-3 border-[1.5px] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                  on ? "border-primary bg-primary/5" : "border-outline-variant/30 bg-surface-container-lowest"
                }`}
              >
                <span className={`w-[22px] h-[22px] rounded-md border-2 flex items-center justify-center shrink-0 ${on ? "bg-primary border-primary text-on-primary" : "border-outline-variant"}`}>
                  {on && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-on-surface">{c.name}</span>
                  {n && countLabel(n) && <span className="block text-[11px] text-on-surface-variant">{countLabel(n)}</span>}
                </span>
                {counts && !n?.topics && <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-1 rounded-full whitespace-nowrap">Notes soon</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 px-5 pt-6 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] bg-gradient-to-t from-surface via-surface to-transparent">
        <div className="max-w-lg mx-auto">
          {error && <p className="text-sm text-red-600 text-center mb-2">{error}</p>}
          <button
            onClick={save}
            disabled={!full || busy}
            className="w-full h-[52px] rounded-2xl bg-primary text-on-primary font-bold flex items-center justify-center gap-2 disabled:bg-[#d9cfe2] dark:disabled:bg-[#3d1f5c] cursor-pointer disabled:cursor-not-allowed"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" />}
            {full ? "Save my courses" : `Pick ${left} more`}
          </button>
          <p className="text-[11px] text-on-surface-variant text-center mt-2">
            {full ? `Taking a carryover? Add it from Summary Notes for ${formatNgn(status?.price ?? 500)}.` : "You can change them when your new session starts"}
          </p>
        </div>
      </div>
    </div>
  );
}
