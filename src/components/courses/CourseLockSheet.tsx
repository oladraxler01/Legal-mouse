"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, CircleCheck, Clock, Crown, GraduationCap, Loader2, PlaySquare, X } from "lucide-react";
import { courseBySlug } from "@/lib/courses";
import { payForCourse, useMyCourses, type LockedDetail } from "@/lib/coursesClient";
import { formatNgn, useProStatus } from "@/lib/proClient";
import PayUnavailable from "@/components/pay/PayUnavailable";

/** The "Add a course (₦500)" and "Topic 6 onward is on Pro" sheets. Opened from anywhere with showLocked(). */
export default function CourseLockSheet() {
  const [d, setD] = useState<LockedDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const courses = useMyCourses();
  const pro = useProStatus();

  useEffect(() => {
    const on = (e: Event) => {
      setD((e as CustomEvent<LockedDetail>).detail);
      setError(null);
      setBusy(false);
    };
    window.addEventListener("lm-locked", on);
    return () => window.removeEventListener("lm-locked", on);
  }, []);
  if (!d) return null;

  const course = courseBySlug(d.course);
  const close = () => setD(null);
  const price = courses?.price ?? 500;
  const from = pro ? formatNgn(Math.min(pro.plans.monthly.priceNgn, pro.plans.yearly.priceNgn)) : "";

  const pay = async () => {
    setBusy(true);
    setError(null);
    const err = await payForCourse(d.course);
    if (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[10050] flex items-end md:items-center justify-center" role="dialog" aria-label={d.locked === "pro" ? "Pro topic" : "Add a course"}>
      <div className="absolute inset-0 bg-black/50" onClick={close} />
      <div className="relative w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-3xl px-6 pt-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:pb-6 text-center shadow-2xl">
        <button onClick={close} aria-label="Close" className="absolute right-4 top-4 p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container cursor-pointer">
          <X className="w-5 h-5" />
        </button>
        <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3">
          {d.locked === "pro" ? <Crown className="w-7 h-7" /> : <GraduationCap className="w-7 h-7" />}
        </div>

        {d.locked === "pro" ? (
          <>
            <h2 className="font-headline font-extrabold text-lg text-on-surface">Topic 6 onward is on Pro</h2>
            <p className="text-sm text-on-surface-variant mt-2">You&apos;ve got the first 5 topics of every course you picked. Go Pro for all the topics in your courses.</p>
            <div className="text-left bg-surface-container-low rounded-2xl p-4 my-4 space-y-2.5 text-sm font-medium text-on-surface">
              <p className="flex items-center gap-2.5"><CircleCheck className="w-4 h-4 text-primary shrink-0" /> Every topic in your courses</p>
              <p className="flex items-center gap-2.5"><CircleCheck className="w-4 h-4 text-primary shrink-0" /> Unlimited downloads</p>
              <p className="flex items-center gap-2.5"><CircleCheck className="w-4 h-4 text-primary shrink-0" /> Unlimited AI questions</p>
            </div>
            <Link href="/pro" onClick={close} className="flex items-center justify-center gap-2 h-12 rounded-2xl bg-primary text-on-primary font-bold">
              <Crown className="w-5 h-5" /> See Pro{from && ` · from ${from}`}
            </Link>
            <button onClick={close} className="mt-3 text-sm font-semibold text-on-surface-variant cursor-pointer">Maybe later</button>
          </>
        ) : (
          <>
            <h2 className="font-headline font-extrabold text-lg text-on-surface">Add {course?.name ?? "this course"}</h2>
            <p className="font-headline font-extrabold text-3xl text-primary mt-1">{formatNgn(price)}</p>
            <p className="text-xs text-on-surface-variant">for this session</p>
            <div className="text-left bg-surface-container-low rounded-2xl p-4 my-4 space-y-2.5 text-sm font-medium text-on-surface">
              <p className="flex items-center gap-2.5"><BookOpen className="w-4 h-4 text-primary shrink-0" /> {course?.name} summary notes (topics 1–5 free)</p>
              <p className="flex items-center gap-2.5"><PlaySquare className="w-4 h-4 text-primary shrink-0" /> {course?.name} videos</p>
              <p className="flex items-center gap-2.5"><Clock className="w-4 h-4 text-primary shrink-0" /> Until your school&apos;s new session</p>
            </div>
            {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
            {courses && !courses.online ? (
              <PayUnavailable />
            ) : (
              <button onClick={pay} disabled={busy} className="w-full flex items-center justify-center gap-2 h-12 rounded-2xl bg-primary text-on-primary font-bold disabled:opacity-60 cursor-pointer">
                {busy && <Loader2 className="w-5 h-5 animate-spin" />} Pay {formatNgn(price)}
              </button>
            )}
            <button onClick={close} className="mt-3 text-sm font-semibold text-on-surface-variant cursor-pointer">Not now</button>
          </>
        )}
      </div>
    </div>
  );
}
