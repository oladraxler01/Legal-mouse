"use client";
import { handleLimit } from "@/lib/proClient";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, Home, Volume2, Square, Check, AlertTriangle, X, RotateCw } from "lucide-react";
import { useVoice } from "@/lib/useVoice";
import type { CoachJudgment } from "@/app/api/coach/judgment/route";

type HearingItem = { role: "advocate" | "opponent" | "bench"; text: string };
type Session = {
  hearing?: HearingItem[];
  issues?: string[];
  caseTitle?: string;
  documents?: string;
  caseNature?: string;
  transcriptHistory?: { role: "advocate" | "opponent"; text: string }[];
};
type Judgment = CoachJudgment & { bench: string };

const SESSION_KEY = "legalmouse_coach_session";
const JUDGMENT_KEY = "legalmouse_coach_judgment";

/** Renders **bold** findings inside a paragraph. */
function withBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <b key={i} className="font-bold text-on-surface">{part.slice(2, -2)}</b> : <React.Fragment key={i}>{part}</React.Fragment>
  );
}

export default function JudgmentPage() {
  const router = useRouter();
  const voice = useVoice();
  const [session, setSession] = useState<Session | null>(null);
  const [judgment, setJudgment] = useState<Judgment | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "empty">("loading");
  const [error, setError] = useState("");

  const fetchJudgment = useCallback(async (s: Session) => {
    const hearing: HearingItem[] = s.hearing?.length ? s.hearing : s.transcriptHistory ?? [];
    if (!hearing.some((h) => h.role === "advocate")) {
      setStatus("empty");
      return;
    }
    setStatus("loading");
    try {
      const res = await fetch("/api/coach/judgment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ history: hearing, issues: s.issues, caseTitle: s.caseTitle, documents: s.documents, caseNature: s.caseNature }),
      });
      const data = await res.json().catch(() => ({}));
      handleLimit(res, data);
      if (!res.ok) throw new Error(data.error || "The judgment couldn't be written just now. Please try again.");
      setJudgment(data);
      localStorage.setItem(JUDGMENT_KEY, JSON.stringify(data));
      setStatus("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    let s: Session | null = null;
    try {
      s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession(s);
    if (!s) return setStatus("empty");
    try {
      const saved = JSON.parse(localStorage.getItem(JUDGMENT_KEY) || "null");
      if (saved?.outcome) {
        setJudgment(saved);
        return setStatus("ready");
      }
    } catch {}
    fetchJudgment(s);
  }, [fetchJudgment]);

  const handleRetry = () => {
    voice.stop();
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(JUDGMENT_KEY);
    router.push("/coach?mode=ai");
  };

  const hearJudgment = () => {
    if (!judgment) return;
    if (voice.speaking) return voice.stop();
    const text = [judgment.outcome.toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) + ".", ...judgment.judgment].join(" ").replace(/\*\*/g, "");
    voice.speak(text, session?.caseNature === "ARBITRATION" ? "arbitrator" : "judge");
  };

  const nature = (session?.caseNature || "CRIMINAL").toLowerCase();
  const hearing: HearingItem[] = session?.hearing?.length ? session.hearing : session?.transcriptHistory ?? [];
  const exchanges = hearing.filter((h) => h.role === "advocate").length;
  const tone =
    judgment?.outcomeType === "upheld"
      ? { box: "bg-green-500/5 border-green-500/25 text-green-700 dark:text-green-400", dot: "bg-green-500/10", Icon: Check }
      : judgment?.outcomeType === "partly"
        ? { box: "bg-amber-500/5 border-amber-500/25 text-amber-700 dark:text-amber-400", dot: "bg-amber-500/10", Icon: Check }
        : { box: "bg-red-500/5 border-red-500/25 text-red-700 dark:text-red-400", dot: "bg-red-500/10", Icon: X };

  return (
    <div className="min-h-full bg-surface text-on-surface">
      <main className="max-w-3xl mx-auto w-full px-5 sm:px-6 py-8 sm:py-12 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 shrink-0 rounded-full border-[3px] border-primary overflow-hidden bg-surface-dim">
            <Image src="/images/mouse-avatar.png" alt="" width={64} height={64} className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">Moot court · {nature}</p>
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight leading-tight">
              Judgment of {judgment?.bench || (session?.caseNature === "ARBITRATION" ? "Arbitrator LegalMouse" : "Justice LegalMouse")}
            </h1>
            <p className="text-sm text-on-surface-variant">
              {session?.caseTitle || "Moot case"}
              {exchanges > 0 && ` · after ${exchanges} ${exchanges === 1 ? "submission" : "submissions"}`}
            </p>
          </div>
        </div>

        {status === "loading" && (
          <div className="rounded-2xl border border-outline-variant/15 bg-surface-container-lowest p-8 text-center">
            <div className="mx-auto mb-4 h-8 w-8 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin" />
            <p className="font-bold">The court is writing its judgment…</p>
            <p className="text-sm text-on-surface-variant mt-1">Reviewing every submission in the hearing. This takes a few seconds.</p>
          </div>
        )}

        {status === "error" && (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-6 text-center">
            <AlertTriangle className="mx-auto h-7 w-7 text-red-600 mb-2" />
            <p className="font-bold text-red-700 dark:text-red-400">{error}</p>
            <button onClick={() => session && fetchJudgment(session)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary">
              <RotateCw className="h-4 w-4" /> Try again
            </button>
          </div>
        )}

        {status === "empty" && (
          <div className="rounded-2xl border border-outline-variant/15 bg-surface-container-lowest p-8 text-center">
            <p className="font-bold">No submissions to judge yet.</p>
            <p className="text-sm text-on-surface-variant mt-1">Argue at least once in the courtroom, then end the session to receive a judgment.</p>
          </div>
        )}

        {status === "ready" && judgment && (
          <>
            {/* Verdict */}
            <div className={`rounded-2xl border p-5 sm:p-6 flex items-center gap-4 ${tone.box}`}>
              <div className={`w-12 h-12 shrink-0 rounded-full flex items-center justify-center ${tone.dot}`}>
                <tone.Icon className="w-6 h-6" strokeWidth={3} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold tracking-wide uppercase">{judgment.outcome}</h2>
                <p className="text-sm opacity-90 mt-0.5">{judgment.summary}</p>
              </div>
            </div>

            {/* The judgment */}
            <section className="rounded-2xl border border-outline-variant/15 bg-surface-container-lowest p-5 sm:p-6">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-on-surface-variant mb-3">The judgment</p>
              <div className="space-y-4 font-serif text-[17px] leading-relaxed text-on-surface-variant">
                {judgment.judgment.map((para, i) => (
                  <p key={i}>{withBold(para)}</p>
                ))}
              </div>
            </section>

            {/* Scores */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: "Legal accuracy", value: judgment.legalAccuracy, note: judgment.accuracyNote },
                { label: "Advocacy & demeanour", value: judgment.demeanorScore, note: judgment.demeanorNote },
                { label: "Issues flagged", value: judgment.issuesFlagged, note: judgment.issuesNote },
              ].map((m) => (
                <div key={m.label} className="rounded-2xl border border-outline-variant/15 bg-surface-container-lowest p-4 sm:p-5">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">{m.label}</p>
                  <p className="text-3xl font-extrabold mt-1">{m.value}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{m.note}</p>
                </div>
              ))}
            </div>

            {/* Strengths and improvements */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { title: "What you did well", items: judgment.strengths, Icon: Check, color: "text-green-600" },
                { title: "Where you lost marks", items: judgment.improvements, Icon: AlertTriangle, color: "text-orange-600" },
              ].map((col) => (
                <section key={col.title} className="rounded-2xl border border-outline-variant/15 bg-surface-container-lowest p-5">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-on-surface-variant mb-2">{col.title}</p>
                  {col.items.length === 0 ? (
                    <p className="text-sm text-on-surface-variant">Nothing to note.</p>
                  ) : (
                    <ul className="divide-y divide-outline-variant/10">
                      {col.items.map((it, i) => (
                        <li key={i} className="py-2.5 first:pt-0 flex gap-2 text-sm leading-snug">
                          <col.Icon className={`h-4 w-4 shrink-0 mt-0.5 ${col.color}`} strokeWidth={2.5} />
                          <span>
                            {it.point}
                            {it.quote && <span className="block font-serif italic text-[15px] text-on-surface-variant mt-1">“{it.quote}”</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>

            {/* Authorities */}
            {judgment.authorities.length > 0 && (
              <section className="rounded-2xl border border-outline-variant/15 bg-surface-container-lowest p-5 sm:p-6">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-on-surface-variant mb-2">Authorities to study</p>
                <div className="divide-y divide-outline-variant/10">
                  {judgment.authorities.map((a, i) => (
                    <div key={i} className="py-2.5 flex flex-col sm:flex-row sm:gap-4 text-sm">
                      <b className="sm:w-52 shrink-0">{a.name}</b>
                      <span className="text-on-surface-variant">{a.why}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Hearing record */}
            {hearing.length > 0 && (
              <details className="rounded-2xl border border-outline-variant/15 bg-surface-container-lowest p-5">
                <summary className="cursor-pointer text-[10.5px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">Record of the hearing</summary>
                <div className="mt-3 space-y-3 max-h-72 overflow-y-auto">
                  {hearing.map((h, i) => (
                    <div key={i}>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${h.role === "advocate" ? "text-primary" : h.role === "bench" ? "text-on-surface" : "text-amber-600"}`}>
                        {h.role === "advocate" ? "You" : h.role === "bench" ? "The bench" : "Opposing counsel"}
                      </span>
                      <p className="font-serif italic text-on-surface-variant leading-relaxed">{h.text}</p>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row justify-center gap-3 mt-4">
          {status === "ready" && (
            <button onClick={hearJudgment} className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-outline-variant/30 font-bold text-xs uppercase tracking-widest hover:bg-surface-container-high">
              {voice.speaking ? <Square className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {voice.speaking ? "Stop" : "Hear the judgment"}
            </button>
          )}
          <button onClick={handleRetry} className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-outline-variant/30 font-bold text-xs uppercase tracking-widest hover:bg-surface-container-high">
            <ArrowLeft className="w-4 h-4" /> Retry simulation
          </button>
          <button onClick={() => router.push("/dashboard")} className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-xs uppercase tracking-widest shadow-lg shadow-primary/20">
            <Home className="w-4 h-4" /> Back to dashboard
          </button>
        </div>
      </main>
    </div>
  );
}
