"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, Gavel, Loader2, Mic, MicOff, Play, SkipForward, Square, Trash2, Volume2, VolumeX, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { useVoice } from "@/lib/useVoice";
import { useDictation } from "@/lib/useDictation";
import type { VivaFeedback, VivaSession } from "@/lib/supervisor";
import type { SvProject } from "@/lib/useSvProject";
import { SectionTitle, btn, btnGhost, card, input } from "./ui";

const VERDICT = {
  ready: { label: "Ready to defend", tone: "text-green-600 bg-green-500/10" },
  nearly_ready: { label: "Nearly ready", tone: "text-amber-700 bg-amber-500/10" },
  not_ready: { label: "Not ready yet", tone: "text-red-600 bg-red-500/10" },
} as const;

const scoreTone = (s: number, max = 10) => (s / max >= 0.7 ? "text-green-600" : s / max >= 0.5 ? "text-amber-600" : "text-red-600");

async function call(body: object) {
  const res = await fetch("/api/supervisor/viva", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data as { session: VivaSession; feedback?: VivaFeedback; followup?: string | null };
}

export default function DefenceRoom({ project, isOwner, hasChapters }: { project: SvProject; isOwner: boolean; hasChapters: boolean }) {
  const [sessions, setSessions] = useState<VivaSession[] | null>(null);
  const [active, setActive] = useState<VivaSession | null>(null);
  const [setup, setSetup] = useState({ count: 8, mode: "voice" as "voice" | "text" });
  const [answer, setAnswer] = useState("");
  const [lastFeedback, setLastFeedback] = useState<{ feedback: VivaFeedback; followup: string | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const voice = useVoice();
  const dictation = useDictation(useCallback((t: string) => setAnswer((a) => (a ? `${a} ${t}` : t)), []));
  const spokenRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await createClient().from("sv_viva_sessions").select("*").eq("project_id", project.id).order("created_at", { ascending: false });
    setSessions((data as VivaSession[]) || []);
  }, [project.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    load();
  }, [load]);

  const q = active && active.status === "active" ? active.questions[active.current] : null;

  // Read each new question aloud in voice mode (once per question).
  useEffect(() => {
    if (!q || !active || active.mode !== "voice" || muted || lastFeedback) return;
    if (spokenRef.current === q.id) return;
    spokenRef.current = q.id;
    voice.speak(`${q.panel}. ${q.question}`, "judge");
  }, [q, active, muted, lastFeedback, voice]);

  async function start() {
    setBusy("start");
    setErr(null);
    try {
      const { session } = await call({ action: "start", projectId: project.id, count: setup.count, mode: setup.mode });
      setActive(session);
      setLastFeedback(null);
      setAnswer("");
      spokenRef.current = null;
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(null);
  }

  async function submit(skip = false) {
    if (!active) return;
    dictation.stop();
    voice.stop();
    setBusy("answer");
    setErr(null);
    try {
      const r = await call({ action: "answer", sessionId: active.id, answer: skip ? "(skipped)" : answer });
      setActive(r.session);
      setLastFeedback({ feedback: r.feedback!, followup: r.followup || null });
      setAnswer("");
      if (r.session.mode === "voice" && !muted && r.feedback) {
        const fb = r.feedback;
        voice.speak(`${fb.score} out of ten. ${fb.gaps[0] || fb.strengths[0] || ""}`, "judge");
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(null);
  }

  async function finish() {
    if (!active) return;
    dictation.stop();
    voice.stop();
    setBusy("finish");
    setErr(null);
    try {
      const { session } = await call({ action: "finish", sessionId: active.id });
      setActive(session);
      setLastFeedback(null);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(null);
  }

  async function remove(s: VivaSession) {
    if (!confirm("Delete this practice session?")) return;
    await createClient().from("sv_viva_sessions").delete().eq("id", s.id);
    if (active?.id === s.id) setActive(null);
    load();
  }

  /* ── Report view ── */
  if (active && active.status === "finished" && active.report) {
    const r = active.report;
    const v = VERDICT[r.verdict];
    return (
      <div className="space-y-5 max-w-4xl">
        <button onClick={() => setActive(null)} className="text-sm font-bold text-on-surface-variant">← All sessions</button>
        <div className={`${card} flex flex-wrap items-center gap-6`}>
          <div className="text-center">
            <p className={`font-headline text-5xl font-bold ${scoreTone(r.score, 100)}`}>{r.score}</p>
            <p className="text-xs text-on-surface-variant">out of 100</p>
          </div>
          <div className="flex-1 min-w-[14rem]">
            <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full mb-2 ${v.tone}`}>{v.label}</span>
            <p className="text-sm">{r.summary}</p>
          </div>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div className={card}>
            <p className="font-bold mb-2 text-green-700">Strengths</p>
            <ul className="space-y-1.5 text-sm list-disc pl-5">{r.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
          <div className={card}>
            <p className="font-bold mb-2 text-red-600">Weaknesses</p>
            <ul className="space-y-1.5 text-sm list-disc pl-5">{r.weaknesses.map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        </div>
        <div className={card}>
          <p className="font-bold mb-3">Revision plan before your defence</p>
          <ol className="space-y-3">
            {r.revision_plan.map((p, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full h-fit ${p.priority === "high" ? "bg-red-500/10 text-red-600" : p.priority === "medium" ? "bg-amber-500/10 text-amber-700" : "bg-sky-500/10 text-sky-700"}`}>{p.priority}</span>
                <span><b>{p.topic}.</b> {p.action}</span>
              </li>
            ))}
          </ol>
        </div>
        <Transcript session={active} />
      </div>
    );
  }

  /* ── Live viva ── */
  if (active && active.status === "active") {
    const total = active.questions.length;
    const done = active.current >= total;
    return (
      <div className="max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-on-surface-variant">Question {Math.min(active.current + 1, total)} of {total}</p>
          <div className="flex gap-2">
            {active.mode === "voice" && (
              <button onClick={() => { setMuted(!muted); voice.stop(); }} className={btnGhost} title={muted ? "Unmute examiner" : "Mute examiner"}>
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
            <button onClick={finish} disabled={!!busy || !active.questions.some((x) => x.feedback)} className={btnGhost}>
              <Square className="w-4 h-4" /> End and get my result
            </button>
          </div>
        </div>
        <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden">
          <div className="h-full bg-primary transition-all" style={{ width: `${(active.current / total) * 100}%` }} />
        </div>

        {lastFeedback && (
          <FeedbackCard fb={lastFeedback.feedback} followup={lastFeedback.followup} />
        )}

        {lastFeedback ? (
          done ? (
            <button onClick={finish} disabled={!!busy} className={btn}>{busy === "finish" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} See my result</button>
          ) : (
            <button onClick={() => { setLastFeedback(null); voice.stop(); }} className={btn}><Play className="w-4 h-4" /> {lastFeedback.followup ? "Answer the follow-up" : "Next question"}</button>
          )
        ) : q ? (
          <div className={`${card} space-y-4`}>
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"><Gavel className="w-5 h-5" /></span>
              <div>
                <p className="text-xs font-bold text-primary">{q.panel}{q.is_followup ? " · follow-up" : ""} · {q.category}{q.chapter ? ` · ${q.chapter}` : ""}</p>
                <p className="font-headline text-lg md:text-xl font-bold leading-snug mt-1">{q.question}</p>
                {voice.speaking && <p className="text-xs text-on-surface-variant mt-1">The examiner is speaking…</p>}
              </div>
            </div>
            <textarea rows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} className={`${input} leading-relaxed`} placeholder={active.mode === "voice" ? "Press the microphone and answer out loud, or type." : "Type your answer as you would say it to the panel."} />
            {dictation.listening && dictation.interim && <p className="text-sm text-on-surface-variant italic -mt-2">{dictation.interim}</p>}
            {dictation.error && <p className="text-xs text-amber-700">{dictation.error}</p>}
            <div className="flex flex-wrap gap-2">
              {dictation.supported && (
                <button onClick={() => (dictation.listening ? dictation.stop() : (voice.stop(), dictation.start()))} className={dictation.listening ? "inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-red-600 text-white font-bold text-sm" : btnGhost}>
                  {dictation.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />} {dictation.listening ? "Stop" : "Answer by voice"}
                </button>
              )}
              <button onClick={() => submit(false)} disabled={!!busy || answer.trim().length < 2} className={btn}>
                {busy === "answer" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Submit answer
              </button>
              <button onClick={() => submit(true)} disabled={!!busy} className={btnGhost}><SkipForward className="w-4 h-4" /> Skip</button>
            </div>
          </div>
        ) : (
          <button onClick={finish} disabled={!!busy} className={btn}>{busy === "finish" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} See my result</button>
        )}
        {err && <p className="text-sm text-red-600">{err}</p>}
      </div>
    );
  }

  /* ── Lobby ── */
  return (
    <div className="grid xl:grid-cols-2 gap-6">
      <div className="space-y-5">
        <SectionTitle title="Defence Room" sub="A mock viva with a panel of examiners who have read your project. They question you on your own chapters and weak points, score each answer, and give you a revision plan." />
        {isOwner ? (
          <div className={`${card} space-y-4`}>
            {!hasChapters && <p className="text-xs rounded-xl bg-amber-500/10 text-amber-700 p-3">You haven&apos;t submitted any chapters yet, so the panel can only question you on your blueprint. Practise again once your chapters are in.</p>}
            <div>
              <p className="text-sm font-bold mb-1.5">Length</p>
              <div className="flex gap-2">
                {[5, 8, 12].map((n) => (
                  <button key={n} onClick={() => setSetup({ ...setup, count: n })} className={`px-4 py-2 rounded-xl text-sm font-bold ${setup.count === n ? "bg-primary text-on-primary" : "bg-surface-container-high"}`}>
                    {n} questions
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-bold mb-1.5">How do you want to answer?</p>
              <div className="flex gap-2">
                {(["voice", "text"] as const).map((m) => (
                  <button key={m} onClick={() => setSetup({ ...setup, mode: m })} className={`px-4 py-2 rounded-xl text-sm font-bold ${setup.mode === m ? "bg-primary text-on-primary" : "bg-surface-container-high"}`}>
                    {m === "voice" ? "Out loud (voice)" : "Typing"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-on-surface-variant mt-1.5">In voice mode the examiners speak their questions and you answer with your microphone, like the real defence.</p>
            </div>
            <button onClick={start} disabled={!!busy} className={btn}>{busy === "start" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gavel className="w-4 h-4" />} {busy === "start" ? "The panel is reading your project…" : "Enter the Defence Room"}</button>
            {err && <p className="text-sm text-red-600">{err}</p>}
          </div>
        ) : (
          <p className={`${card} text-sm text-on-surface-variant`}>Your student&apos;s practice sessions appear here, with their scores and the panel&apos;s feedback.</p>
        )}
      </div>
      <div>
        <SectionTitle title="Practice sessions" />
        {sessions === null ? (
          <p className="text-on-surface-variant text-sm">Loading…</p>
        ) : sessions.length === 0 ? (
          <p className="text-on-surface-variant text-sm">No sessions yet.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className={`${card} flex items-center gap-4 !p-4`}>
                <div className="w-14 text-center">
                  {s.report ? <p className={`font-headline text-2xl font-bold ${scoreTone(s.report.score, 100)}`}>{s.report.score}</p> : <p className="text-xs text-on-surface-variant">In progress</p>}
                </div>
                <button onClick={() => { setActive(s); setLastFeedback(null); }} className="flex-1 text-left">
                  <p className="font-bold text-sm">{s.report ? VERDICT[s.report.verdict].label : `Question ${s.current + 1} of ${s.questions.length}`}</p>
                  <p className="text-xs text-on-surface-variant">{new Date(s.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} · {s.questions.length} questions · {s.mode}</p>
                </button>
                {isOwner && <button onClick={() => remove(s)} className="p-2 text-on-surface-variant hover:text-red-600" aria-label="Delete session"><Trash2 className="w-4 h-4" /></button>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FeedbackCard({ fb, followup }: { fb: VivaFeedback; followup: string | null }) {
  return (
    <div className={`${card} space-y-3`}>
      <div className="flex items-center gap-3">
        <p className={`font-headline text-3xl font-bold ${scoreTone(fb.score)}`}>{fb.score}<span className="text-base text-on-surface-variant">/10</span></p>
        {fb.delivery && <p className="text-sm text-on-surface-variant">{fb.delivery}</p>}
      </div>
      {fb.strengths.length > 0 && (
        <div>
          <p className="text-xs font-bold text-green-700 mb-1">What worked</p>
          <ul className="text-sm space-y-1">{fb.strengths.map((s) => <li key={s} className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />{s}</li>)}</ul>
        </div>
      )}
      {fb.gaps.length > 0 && (
        <div>
          <p className="text-xs font-bold text-red-600 mb-1">What was missing</p>
          <ul className="text-sm space-y-1">{fb.gaps.map((s) => <li key={s} className="flex gap-2"><XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />{s}</li>)}</ul>
        </div>
      )}
      {fb.model_outline.length > 0 && (
        <details className="rounded-xl bg-surface p-3">
          <summary className="text-sm font-bold cursor-pointer">A strong answer would cover</summary>
          <ul className="text-sm list-disc pl-5 mt-2 space-y-1">{fb.model_outline.map((s) => <li key={s}>{s}</li>)}</ul>
        </details>
      )}
      {followup && <p className="text-sm rounded-xl bg-primary/10 text-primary p-3 font-medium">The examiner wants to press you on this. A follow-up question is next.</p>}
    </div>
  );
}

function Transcript({ session }: { session: VivaSession }) {
  return (
    <details className={card}>
      <summary className="font-bold cursor-pointer flex items-center gap-2"><ChevronDown className="w-4 h-4" /> Full transcript</summary>
      <ol className="mt-4 space-y-4">
        {session.questions.filter((q) => q.answer).map((q) => (
          <li key={q.id} className="text-sm border-l-2 border-primary/30 pl-3">
            <p className="text-xs font-bold text-primary">{q.panel}{q.is_followup ? " · follow-up" : ""} · {q.category}</p>
            <p className="font-bold">{q.question}</p>
            <p className="mt-1 whitespace-pre-wrap text-on-surface-variant">{q.answer}</p>
            {q.feedback && <p className={`mt-1 font-bold ${scoreTone(q.feedback.score)}`}>{q.feedback.score}/10 <span className="font-normal text-on-surface-variant">{q.feedback.gaps[0]}</span></p>}
          </li>
        ))}
      </ol>
    </details>
  );
}
