"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BookMarked, CheckCircle2, CheckSquare, HelpCircle, Loader2, MessageSquare, RefreshCw, RotateCcw, Send, ShieldQuestion } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { SCORE_AREAS, SEVERITY, countBySeverity, toParagraphs, type ScoreArea, type Severity } from "@/lib/supervisor";
import type { SvComment, SvProject, SvSubmission } from "@/lib/useSvProject";
import AiCheckCard from "./AiCheckCard";
import { SeverityBadge, SeverityCounts, btn, btnGhost, card, input } from "./ui";

const AUTH_STATUS: Record<string, { label: string; tone: string }> = {
  format_ok: { label: "Format looks right", tone: "text-green-600" },
  format_issue: { label: "Format problem", tone: "text-orange-600" },
  not_verified: { label: "Not verified, check the source", tone: "text-amber-600" },
  unknown_authority: { label: "Couldn't identify, check it exists", tone: "text-red-600" },
};

interface Props {
  project: SvProject;
  submissions: SvSubmission[];
  comments: SvComment[];
  isOwner: boolean;
  isSupervisor: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  reload: () => void;
  nameOf: (uid: string) => string;
  me: string | null;
}

export default function ReviewView({ project, submissions, comments, isOwner, isSupervisor, selectedId, onSelect, reload, nameOf, me }: Props) {
  const sub = submissions.find((s) => s.id === selectedId) || submissions[0];
  const [filter, setFilter] = useState<Severity | "all">("all");
  const [focusPara, setFocusPara] = useState<number | null>(null);
  const [showText, setShowText] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  // While a review is running, refresh every few seconds.
  const pending = submissions.some((s) => s.status === "reviewing" || s.status === "submitted");
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(reload, 6000);
    return () => clearInterval(t);
  }, [pending, reload]);

  const paragraphs = useMemo(() => (sub ? toParagraphs(sub.content) : []), [sub]);
  if (!sub) return <div className={`${card} text-sm text-on-surface-variant`}>Nothing submitted yet. Submit your proposal or a chapter to get your first review.</div>;

  const r = sub.review;
  const issues = (r?.issues || []).filter((i) => filter === "all" || i.severity === filter);
  const subComments = comments.filter((c) => c.submission_id === sub.id);

  async function retry() {
    setBusy("retry");
    setMsg(null);
    const res = await fetch("/api/supervisor/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ submissionId: sub.id }) });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) setMsg(body.error || "The review failed.");
    reload();
  }

  async function decide(decision: "approved" | "returned") {
    setBusy(decision);
    const { error } = await createClient().rpc("decide_submission", { p_submission: sub.id, p_decision: decision, p_note: note });
    setBusy(null);
    if (error) return setMsg(error.message);
    setNote("");
    reload();
  }

  async function addComment() {
    if (!comment.trim()) return;
    setBusy("comment");
    const { error } = await createClient().from("sv_comments").insert({ project_id: project.id, submission_id: sub.id, body: comment.trim(), paragraph: focusPara, author_id: me });
    setBusy(null);
    if (error) return setMsg(error.message);
    setComment("");
    reload();
  }

  const goPara = (n: number) => {
    setShowText(true);
    setFocusPara(n);
    setTimeout(() => document.getElementById(`para-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  return (
    <div className="grid xl:grid-cols-[18rem_1fr] gap-6">
      {/* Submission list */}
      <aside className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Submissions</p>
        {submissions.map((s) => {
          const c = countBySeverity(s.review?.issues);
          return (
            <button key={s.id} onClick={() => onSelect(s.id)} className={`w-full text-left rounded-xl border p-3 transition-colors ${s.id === sub.id ? "border-primary/50 bg-primary/5" : "border-outline-variant/20 bg-surface-container-low hover:border-primary/30"}`}>
              <p className="font-bold text-sm">{s.label}</p>
              <p className="text-xs text-on-surface-variant">Version {s.version} · {new Date(s.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}</p>
              <p className="text-xs mt-1">
                {s.status === "reviewed" ? (
                  <span className="text-on-surface-variant">{c.critical} critical · {c.major} major</span>
                ) : s.status === "failed" ? (
                  <span className="text-red-600">Review failed</span>
                ) : (
                  <span className="text-amber-600 inline-flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Reviewing</span>
                )}
                {s.decision && <span className={`ml-2 font-bold ${s.decision === "approved" ? "text-green-600" : "text-orange-600"}`}>{s.decision === "approved" ? "Approved" : "Returned"}</span>}
              </p>
            </button>
          );
        })}
      </aside>

      <div className="space-y-5 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-2xl font-bold">{sub.label}</h2>
            <p className="text-sm text-on-surface-variant">
              Version {sub.version}
              {sub.file_name && ` · ${sub.file_name}`}
              {sub.reviewed_at && sub.status === "reviewed" && ` · reviewed ${new Date(sub.reviewed_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`}
            </p>
            {sub.note && <p className="text-sm mt-1"><b>Student&apos;s note:</b> {sub.note}</p>}
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowText((v) => !v)} className={btnGhost}>{showText ? "Hide" : "Show"} chapter text</button>
            {isOwner && (sub.status === "failed" || sub.status === "submitted" || sub.status === "reviewed") && (
              <button onClick={retry} disabled={!!busy} className={btnGhost} title="Run the review again">
                {busy === "retry" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} {sub.status === "reviewed" ? "Re-review" : "Run review"}
              </button>
            )}
          </div>
        </div>
        {msg && <p className="text-sm text-red-600">{msg}</p>}

        {sub.decision && (
          <div className={`${card} ${sub.decision === "approved" ? "border-green-500/30 bg-green-500/5" : "border-orange-500/30 bg-orange-500/5"}`}>
            <p className={`font-bold flex items-center gap-2 ${sub.decision === "approved" ? "text-green-600" : "text-orange-600"}`}>
              {sub.decision === "approved" ? <CheckCircle2 className="w-5 h-5" /> : <RotateCcw className="w-5 h-5" />}
              {sub.decision === "approved" ? "Approved by your supervisor" : "Returned for corrections by your supervisor"}
            </p>
            {sub.decision_note && <p className="text-sm mt-1">{sub.decision_note}</p>}
          </div>
        )}

        {sub.status !== "reviewed" || !r ? (
          <div className={`${card} flex items-center gap-3 text-sm`}>
            {sub.status === "failed" ? (
              <><AlertTriangle className="w-5 h-5 text-red-600" /> The review didn&apos;t finish. {isOwner ? "Press Run review to try again." : "The student can run it again."}</>
            ) : (
              <><Loader2 className="w-5 h-5 animate-spin text-primary" /> Supervising this chapter: checking relevance, legal accuracy, analysis, structure and citations. This takes one to three minutes.</>
            )}
          </div>
        ) : (
          <>
            <div className={card}>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Overall</p>
              <p className="leading-relaxed mb-3">{r.summary}</p>
              <p className="text-sm text-on-surface-variant"><b className="text-on-surface">Chapter function:</b> {r.chapter_function}</p>
              <div className="mt-4"><SeverityCounts counts={countBySeverity(r.issues)} /></div>
            </div>

            <div className={card}>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">Scorecard</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {(Object.keys(SCORE_AREAS) as ScoreArea[]).map((k) => {
                  const s = r.scorecard[k];
                  const nv = !s || s.score === null || s.status === "not_verified";
                  return (
                    <div key={k} className="rounded-xl bg-surface p-3 border border-outline-variant/15">
                      <div className="flex justify-between items-baseline mb-1">
                        <span className="text-sm font-bold">{SCORE_AREAS[k]}</span>
                        <span className={nv ? "text-xs font-bold text-amber-600" : "font-headline text-xl font-bold"}>{nv ? "Not verified" : s.score}</span>
                      </div>
                      <p className="text-xs text-on-surface-variant leading-relaxed">{s?.reason}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {!!r.resolved_from_previous?.length && (
              <div className={`${card} border-green-500/30`}>
                <p className="text-xs font-bold uppercase tracking-wider text-green-600 mb-2">Resolved since the last version</p>
                <ul className="space-y-1.5 text-sm">
                  {r.resolved_from_previous.map((x, n) => (
                    <li key={n} className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" /><span><b>{x.title}</b>: {x.note}</span></li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mr-2">Issues</p>
                {(["all", "critical", "major", "moderate", "minor"] as const).map((f) => (
                  <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-xs font-bold ${filter === f ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant"}`}>
                    {f === "all" ? `All (${r.issues.length})` : `${SEVERITY[f].label} (${r.issues.filter((i) => i.severity === f).length})`}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {issues.length === 0 && <p className="text-sm text-on-surface-variant">No issues in this category.</p>}
                {issues.map((i) => (
                  <div key={i.id} className={card}>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <SeverityBadge s={i.severity} />
                      <span className="text-xs text-on-surface-variant">{SCORE_AREAS[i.area as ScoreArea] || i.area}</span>
                      {i.status === "still_open" && <span className="text-[11px] font-bold uppercase tracking-wider text-red-600">Still open from last version</span>}
                      {i.source && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface-container-high">Source: {i.source}</span>}
                    </div>
                    <p className="font-bold mb-1">{i.title}</p>
                    <p className="text-sm leading-relaxed mb-2">{i.explanation}</p>
                    {i.quote && <blockquote className="text-sm italic border-l-2 border-primary/40 pl-3 my-2 text-on-surface-variant">&ldquo;{i.quote}&rdquo;</blockquote>}
                    <p className="text-sm"><b>What to do:</b> {i.fix}</p>
                    {i.rule && <p className="text-xs text-on-surface-variant mt-1.5">Measured against: {i.rule}</p>}
                    {!!i.paragraphs?.length && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {i.paragraphs.map((n) => (
                          <button key={n} onClick={() => goPara(n)} className="text-xs font-bold px-2 py-1 rounded-lg bg-primary/10 text-primary">¶ {n}</button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <AiCheckCard submissionId={sub.id} check={r.ai_check} canRun={isOwner} fileLabel={sub.label} onDone={reload} onJump={goPara} />

            <div className="grid lg:grid-cols-2 gap-5">
              <div className={card}>
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2 flex items-center gap-1.5"><CheckSquare className="w-4 h-4" /> Correction checklist</p>
                <ol className="list-decimal pl-5 space-y-1.5 text-sm">{r.checklist.map((c, n) => <li key={n}>{c}</li>)}</ol>
              </div>
              <div className={card}>
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2 flex items-center gap-1.5"><HelpCircle className="w-4 h-4" /> Questions an examiner would ask</p>
                <ul className="space-y-1.5 text-sm list-disc pl-5">{r.questions_to_consider.map((c, n) => <li key={n}>{c}</li>)}</ul>
              </div>
            </div>

            {!!r.authorities?.length && (
              <div className={card}>
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1 flex items-center gap-1.5"><BookMarked className="w-4 h-4" /> Authorities cited</p>
                <p className="text-xs text-on-surface-variant mb-3 flex gap-1.5"><ShieldQuestion className="w-4 h-4 shrink-0" /> The format is checked, and cases and statutes are matched against the Legal Mouse library where possible. A library match shows the authority exists, not that it supports your point. Always confirm a case or statute against the law report or official text before you submit.</p>
                <ul className="divide-y divide-outline-variant/15 text-sm">
                  {r.authorities.map((a, n) => (
                    <li key={n} className="py-2">
                      <p className="font-medium">{a.citation}</p>
                      <p className="text-xs"><span className={`font-bold ${AUTH_STATUS[a.status]?.tone || ""}`}>{AUTH_STATUS[a.status]?.label || a.status}</span>{a.note && <span className="text-on-surface-variant"> · {a.note}</span>}</p>
                      {a.library && (
                        <a href={a.library.type === "Case" ? "/authorities/cases" : "/authorities/statutes"} className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-green-500/10 text-green-700">
                          <BookMarked className="w-3 h-3" /> In the Legal Mouse library: {a.library.title}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {showText && (
          <div className={card}>
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">Submitted text</p>
            <div className="space-y-3 max-h-[36rem] overflow-y-auto pr-2">
              {paragraphs.map((p, n) => (
                <p key={n} id={`para-${n + 1}`} onClick={() => setFocusPara(n + 1)} className={`font-serif text-sm leading-relaxed rounded-lg p-2 cursor-pointer ${focusPara === n + 1 ? "bg-primary/10 ring-1 ring-primary/40" : ""}`}>
                  <span className="text-xs font-sans font-bold text-on-surface-variant mr-2">¶{n + 1}</span>{p}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Human supervisor: decision + comments */}
        {isSupervisor && sub.status === "reviewed" && (
          <div className={`${card} border-primary/30`}>
            <p className="font-bold mb-2">Your decision as supervisor</p>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={input} placeholder="Optional note to the student" />
            <div className="flex flex-wrap gap-2 mt-3">
              <button onClick={() => decide("approved")} disabled={!!busy} className={btn}>{busy === "approved" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Approve chapter</button>
              <button onClick={() => decide("returned")} disabled={!!busy} className={btnGhost}>{busy === "returned" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />} Return for corrections</button>
            </div>
          </div>
        )}

        <div className={card}>
          <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3 flex items-center gap-1.5"><MessageSquare className="w-4 h-4" /> Comments on this version</p>
          <div className="space-y-3 mb-3">
            {subComments.length === 0 && <p className="text-sm text-on-surface-variant">No comments yet.</p>}
            {subComments.map((c) => (
              <div key={c.id} className="rounded-xl bg-surface p-3 border border-outline-variant/15">
                <p className="text-xs text-on-surface-variant mb-1"><b className="text-on-surface">{nameOf(c.author_id)}</b> · {new Date(c.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}{c.paragraph && <> · <button onClick={() => goPara(c.paragraph!)} className="text-primary font-bold">¶{c.paragraph}</button></>}</p>
                <p className="text-sm whitespace-pre-wrap">{c.body}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={comment} onChange={(e) => setComment(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addComment()} className={input} placeholder={focusPara ? `Comment on ¶${focusPara}…` : "Add a comment (tap a paragraph in the text to comment on it)"} />
            <button onClick={addComment} disabled={busy === "comment" || !comment.trim()} className={btn} aria-label="Send comment"><Send className="w-4 h-4" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
