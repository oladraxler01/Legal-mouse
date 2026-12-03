"use client";

import { AlertTriangle, CalendarClock, CheckCircle2, CircleDashed, Clock, MessageSquareQuote, Mic, RotateCcw, ScrollText } from "lucide-react";
import { DEFAULT_CHAPTERS, SCORE_AREAS, chapterLabel, countBySeverity, type ScoreArea } from "@/lib/supervisor";
import type { SvMilestone, SvProject, SvSubmission } from "@/lib/useSvProject";
import { SeverityCounts, card } from "./ui";

export function latestPerChapter(subs: SvSubmission[]) {
  const map = new Map<number, SvSubmission>();
  for (const s of subs) if (!map.has(s.chapter_index) || map.get(s.chapter_index)!.version < s.version) map.set(s.chapter_index, s);
  return map;
}

export default function Overview({ project, submissions, milestones, go, nowMs }: { project: SvProject; submissions: SvSubmission[]; milestones: SvMilestone[]; go: (tab: string) => void; nowMs: number }) {
  const chapters = project.blueprint.chapters?.length ? project.blueprint.chapters : DEFAULT_CHAPTERS;
  const latest = latestPerChapter(submissions);
  const openIssues = [...latest.values()].flatMap((s) => s.review?.issues || []);
  const counts = countBySeverity(openIssues);
  const nextMilestone = milestones.find((m) => !m.done);
  const daysLeft = project.deadline ? Math.ceil((new Date(project.deadline).getTime() - nowMs) / 86400000) : null;

  // Readiness: average of checked scores across the latest reviews; unverified areas are reported, not counted.
  const scores: Partial<Record<ScoreArea, number[]>> = {};
  let unverified = 0;
  for (const s of latest.values()) {
    for (const [k, v] of Object.entries(s.review?.scorecard || {})) {
      if (v.score === null || v.status === "not_verified") unverified++;
      else (scores[k as ScoreArea] ||= []).push(v.score);
    }
  }
  const areaAvg = (Object.keys(SCORE_AREAS) as ScoreArea[]).map((k) => ({ k, v: scores[k]?.length ? Math.round(scores[k]!.reduce((a, b) => a + b, 0) / scores[k]!.length) : null }));
  const blueprintDone = !!project.blueprint_review;

  const statusOf = (i: number) => {
    const s = latest.get(i);
    if (!s) return { icon: <CircleDashed className="w-4 h-4" />, text: "Not submitted", tone: "text-on-surface-variant" };
    if (s.decision === "approved") return { icon: <CheckCircle2 className="w-4 h-4" />, text: `Approved by supervisor · v${s.version}`, tone: "text-green-600" };
    if (s.decision === "returned") return { icon: <RotateCcw className="w-4 h-4" />, text: `Returned for corrections · v${s.version}`, tone: "text-orange-600" };
    if (s.status === "reviewed") return { icon: <ScrollText className="w-4 h-4" />, text: `Reviewed · v${s.version}`, tone: "text-primary" };
    if (s.status === "reviewing") return { icon: <Clock className="w-4 h-4" />, text: "Reviewing…", tone: "text-amber-600" };
    if (s.status === "failed") return { icon: <AlertTriangle className="w-4 h-4" />, text: "Review failed, retry", tone: "text-red-600" };
    return { icon: <Clock className="w-4 h-4" />, text: `Submitted · v${s.version}`, tone: "text-on-surface-variant" };
  };

  return (
    <div className="grid lg:grid-cols-3 gap-5">
      <div className="lg:col-span-2 space-y-5">
        <div className={card}>
          <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">Open issues across your latest drafts</p>
          <SeverityCounts counts={counts} />
          {counts.critical > 0 && <p className="mt-3 text-sm text-red-600 font-medium">Fix critical issues first: they can undermine the whole project at defence.</p>}
        </div>

        <div className={card}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Progress</p>
            <button onClick={() => go("submit")} className="text-sm font-bold text-primary">Submit a chapter</button>
          </div>
          <ul className="divide-y divide-outline-variant/15">
            <li className="py-3 flex items-center gap-3">
              {blueprintDone ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <CircleDashed className="w-4 h-4 text-on-surface-variant" />}
              <button onClick={() => go("blueprint")} className="flex-1 text-left font-medium">Research blueprint</button>
              <span className={`text-xs ${blueprintDone ? "text-green-600" : "text-on-surface-variant"}`}>{blueprintDone ? (project.blueprint_review?.coherent ? "Coherent" : "Checked, needs work") : "Not checked"}</span>
            </li>
            {[0, ...chapters.map((_, i) => i + 1)].map((i) => {
              const st = statusOf(i);
              return (
                <li key={i} className="py-3 flex items-center gap-3">
                  <span className={st.tone}>{st.icon}</span>
                  <button onClick={() => go(latest.get(i) ? "reviews" : "submit")} className="flex-1 text-left font-medium">{chapterLabel(i, chapters)}</button>
                  <span className={`text-xs ${st.tone}`}>{st.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="space-y-5">
        <div className={card}>
          <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2 flex items-center gap-1.5"><CalendarClock className="w-4 h-4" /> Deadline</p>
          {daysLeft === null ? (
            <p className="text-sm text-on-surface-variant">No deadline set.</p>
          ) : (
            <p className="font-headline text-3xl font-bold">{daysLeft >= 0 ? `${daysLeft} days` : "Passed"}<span className="block text-sm font-normal text-on-surface-variant">{new Date(project.deadline!).toLocaleDateString(undefined, { dateStyle: "full" })}</span></p>
          )}
          {nextMilestone && <p className="mt-3 text-sm"><b>Next milestone:</b> {nextMilestone.title}{nextMilestone.due_date && ` · ${new Date(nextMilestone.due_date).toLocaleDateString(undefined, { dateStyle: "medium" })}`}</p>}
        </div>

        <div className={card}>
          <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">Scorecard (latest drafts)</p>
          <ul className="space-y-2.5">
            {areaAvg.map(({ k, v }) => (
              <li key={k}>
                <div className="flex justify-between text-sm mb-1"><span>{SCORE_AREAS[k]}</span><b className={v === null ? "text-on-surface-variant font-medium" : ""}>{v === null ? "Not verified" : v}</b></div>
                <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden"><div className="h-full bg-primary" style={{ width: `${v ?? 0}%` }} /></div>
              </li>
            ))}
          </ul>
          {unverified > 0 && <p className="mt-3 text-xs text-on-surface-variant">{unverified} check{unverified > 1 ? "s" : ""} couldn&apos;t be verified automatically. Those need your own checking against primary sources.</p>}
        </div>

        <div className={`${card} border-dashed`}>
          <p className="font-bold mb-1 flex items-center gap-2"><Mic className="w-4 h-4 text-primary" /> Get defence-ready</p>
          <p className="text-sm text-on-surface-variant flex gap-2 mb-3"><MessageSquareQuote className="w-4 h-4 shrink-0 mt-0.5" /> Practise a voice mock viva built from your own project, and run a whole-project audit before you submit.</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => go("defence")} className="px-4 py-2 rounded-xl bg-primary text-on-primary text-sm font-bold">Defence Room</button>
            <button onClick={() => go("audit")} className="px-4 py-2 rounded-xl bg-surface-container-high text-sm font-bold">Final Audit</button>
          </div>
        </div>
      </div>
    </div>
  );
}
