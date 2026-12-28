"use client";

import { useEffect, useState } from "react";

/* Browser side of course selection: this student's courses, and the "locked" sheets. */

export type MyCoursesStatus = {
  enabled: boolean;
  picked: string[];
  paid: string[];
  mine: string[];
  needsPick: boolean;
  sessionStart: string | null;
  pro: boolean;
  price: number;
  online: boolean;
};
export type LockedDetail = { locked: "course" | "pro"; course: string };

let cache: MyCoursesStatus | null = null;
let inflight: Promise<MyCoursesStatus | null> | null = null;
const EVT = "lm-courses";

export function refreshCourses(): Promise<MyCoursesStatus | null> {
  inflight = fetch("/api/courses", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: MyCoursesStatus | null) => {
      if (d) {
        cache = d;
        window.dispatchEvent(new CustomEvent(EVT));
      }
      return d;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** This student's courses, shared by every component on the page. */
export function useMyCourses() {
  const [status, setStatus] = useState<MyCoursesStatus | null>(cache);
  useEffect(() => {
    const on = () => setStatus(cache);
    window.addEventListener(EVT, on);
    if (!cache && !inflight) void refreshCourses();
    return () => window.removeEventListener(EVT, on);
  }, []);
  return status;
}

/** Opens the "Add course" (₦500) or "Topic 6 onward is on Pro" sheet. */
export function showLocked(detail: LockedDetail) {
  window.dispatchEvent(new CustomEvent<LockedDetail>("lm-locked", { detail }));
}

/** Starts the Paystack checkout for one extra course. Returns an error message, or sends the browser to Paystack. */
export async function payForCourse(course: string): Promise<string | null> {
  try {
    const res = await fetch("/api/courses/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ course }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.url) return body.error || "Couldn't start the payment. Please try again.";
    window.location.href = body.url;
    return null;
  } catch {
    return "Couldn't start the payment. Check your connection and try again.";
  }
}
