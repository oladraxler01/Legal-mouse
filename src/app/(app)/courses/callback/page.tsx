"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, Loader2, XCircle } from "lucide-react";
import { courseBySlug } from "@/lib/courses";
import { refreshCourses } from "@/lib/coursesClient";

function Callback() {
  const params = useSearchParams();
  const reference = params.get("reference") || params.get("trxref");
  const [state, setState] = useState<{ phase: "checking" | "ok" | "error"; text?: string; course?: string }>(
    reference ? { phase: "checking" } : { phase: "error", text: "No payment reference was returned." }
  );
  const started = useRef(false);

  useEffect(() => {
    if (!reference || started.current) return;
    started.current = true;
    (async () => {
      const res = await fetch("/api/courses/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setState({ phase: "error", text: body.error || "We couldn't confirm the payment." });
      setState({ phase: "ok", course: body.course });
      void refreshCourses();
    })();
  }, [reference]);

  const name = state.course ? courseBySlug(state.course)?.name : undefined;
  return (
    <div className="min-h-[75vh] flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center">
        {state.phase === "checking" && (
          <>
            <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-4" />
            <p className="font-bold text-lg">Confirming your payment…</p>
          </>
        )}
        {state.phase === "ok" && (
          <>
            <div className="w-16 h-16 rounded-2xl bg-green-600/10 text-green-600 flex items-center justify-center mx-auto mb-4">
              <BadgeCheck className="w-9 h-9" />
            </div>
            <h1 className="font-headline font-extrabold text-2xl text-on-surface">{name ? `${name} added` : "Course added"}</h1>
            <p className="text-sm text-on-surface-variant mt-1">Payment confirmed by Paystack. Its notes and videos are now in your app until your school&apos;s new session.</p>
            <Link href="/notes" className="mt-6 flex items-center justify-center h-12 rounded-2xl bg-primary text-on-primary font-bold">Open my notes</Link>
          </>
        )}
        {state.phase === "error" && (
          <>
            <XCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
            <p className="font-bold text-lg">{state.text}</p>
            <p className="text-sm text-on-surface-variant mt-2">If money left your account, it will show up within a few minutes. If not, contact the Legal Mouse team with your Paystack receipt.</p>
            <Link href="/courses/add" className="mt-6 flex items-center justify-center h-12 rounded-2xl bg-surface-container text-on-surface font-bold">Back</Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function CourseCallbackPage() {
  return (
    <Suspense>
      <Callback />
    </Suspense>
  );
}
