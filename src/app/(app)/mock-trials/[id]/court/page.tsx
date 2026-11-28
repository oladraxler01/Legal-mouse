"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gavel,
  Hand,
  Loader2,
  LogOut,
  Megaphone,
  Mic,
  MicOff,
  Radio,
  ScrollText,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import { useMockTrial } from "@/lib/useMockTrial";
import { useVoice } from "@/lib/useVoice";
import { useCourtRoom, type CourtMessage } from "@/components/mockTrial/useCourtRoom";
import { CASE_TYPE_LABELS, groupTitles, seatsFor, type SeatGroup } from "@/lib/mockTrial";
import { PROCEDURES, type ProcedureNature } from "@/app/(app)/coach/procedures";

interface Exhibit {
  id: string;
  label: string;
  description: string | null;
  tendered_by: string | null;
}

export default function CourtroomPage() {
  const { id } = useParams();
  const trialId = String(id);
  const { state, reload } = useMockTrial({ trialId }, 8000);
  const trial = state.status === "ready" ? state.trial : null;

  const voice = useVoice();
  const [banner, setBanner] = useState<{ text: string; kind: "announce" | "ruling" } | null>(null);
  const [readRulingsAloud, setReadRulingsAloud] = useState(true);
  const onMessage = useCallback(
    (m: CourtMessage) => {
      setBanner({ text: m.text, kind: m.type });
      if (m.type === "ruling" && readRulingsAloud) voice.speak(m.text, trial?.case_type === "arbitration" ? "arbitrator" : "judge");
    },
    [readRulingsAloud, voice, trial?.case_type]
  );
  const {
    status: courtStatus,
    error: courtError,
    setError: setCourtError,
    people,
    isModerator,
    connect,
    leave,
    setMic,
    setHand,
    send,
    moderate,
    audioHost,
  } = useCourtRoom(trialId, onMessage);

  const [exhibits, setExhibits] = useState<Exhibit[]>([]);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [exhibitForm, setExhibitForm] = useState({ description: "", tendered_by: "" });

  /* ── Exhibits (live) ─────────────────────────────── */
  useEffect(() => {
    const supabase = createClient();
    const load = () =>
      supabase
        .from("mock_trial_exhibits")
        .select("id, label, description, tendered_by")
        .eq("trial_id", trialId)
        .order("created_at")
        .then(({ data }) => setExhibits((data as Exhibit[]) || []));
    load();
    const ch = supabase
      .channel(`exhibits:${trialId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "mock_trial_exhibits", filter: `trial_id=eq.${trialId}` }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [trialId]);

  const stages = useMemo(() => {
    if (!trial) return [] as string[];
    const proc = PROCEDURES[trial.case_type.toUpperCase() as ProcedureNature];
    return proc.phases.flatMap((p) => p.steps.map((s) => s.title));
  }, [trial]);

  if (state.status === "loading" || !trial) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-3 text-on-surface-variant p-8 text-center">
        {state.status === "loading" ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" /> Opening the courtroom…
          </>
        ) : (
          <>
            <p className="font-bold text-on-surface">{state.status === "error" ? state.message : "You haven't joined this trial."}</p>
            <Link href="/mock-trials" className="text-primary font-bold">
              Mock trials
            </Link>
          </>
        )}
      </div>
    );
  }

  const me = people.find((p) => p.isLocal);
  const inRoom = new Map(people.map((p) => [p.seat === "audience" ? `aud:${p.identity}` : p.seat, p]));
  const speakers = people.filter((p) => p.speaking);
  const hands = people.filter((p) => p.hand && !p.isLocal);
  const withFloor = people.filter((p) => p.canSpeak && !["judge", "clerk", "registrar"].includes(p.seat) && !p.moderator);
  const audience = people.filter((p) => p.seat === "audience");
  const titles = groupTitles(trial.case_type);
  const defs = seatsFor(trial.case_type);
  const stageIndex = Math.min(trial.current_stage, Math.max(stages.length - 1, 0));
  const isAudience = trial.my_seat === "audience";

  async function setStage(stage: number | null, status: string | null = null) {
    const { error } = await createClient().rpc("set_mock_trial_stage", { p_trial: trialId, p_stage: stage, p_status: status });
    if (error) setCourtError(error.message);
    reload();
  }

  async function askAiJudge() {
    if (!aiQuestion.trim() || !trial) return;
    setAiBusy(true);
    const res = await fetch("/api/coach/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: aiQuestion.trim(),
        courtTurn: "JUDICIAL_INTERLOCUTORY",
        caseNature: trial.case_type.toUpperCase(),
        documents: { case: trial.title, facts: trial.case_file?.facts, stage: stages[stageIndex] },
      }),
    });
    const data = await res.json().catch(() => ({}));
    setAiBusy(false);
    const ruling = data.responseSpeech || data.text;
    if (!ruling) return setCourtError("The AI Judge couldn't rule just now. Try again.");
    setAiQuestion("");
    await send({ type: "ruling", text: ruling, from: trial.case_type === "arbitration" ? "AI Arbitrator" : "AI Judge" });
  }

  async function addExhibit() {
    if (!trial) return;
    const side = exhibitForm.tendered_by.toLowerCase().includes("defence") || exhibitForm.tendered_by.toLowerCase().includes("respondent") ? "D" : "P";
    const n = exhibits.filter((e) => e.label.startsWith(`Exhibit ${side}`)).length + 1;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error } = await supabase.from("mock_trial_exhibits").insert({
      trial_id: trialId,
      label: `Exhibit ${side}${n}`,
      description: exhibitForm.description.trim() || null,
      tendered_by: exhibitForm.tendered_by || null,
      added_by: user?.id,
    });
    if (error) return setCourtError("The exhibit couldn't be recorded.");
    setExhibitForm({ description: "", tendered_by: "" });
    const { data: fresh } = await supabase.from("mock_trial_exhibits").select("id, label, description, tendered_by").eq("trial_id", trialId).order("created_at");
    if (fresh) setExhibits(fresh as Exhibit[]);
    send({ type: "announce", text: `Exhibit ${side}${n} admitted${exhibitForm.description ? `: ${exhibitForm.description}` : ""}.`, from: "Registrar" });
  }

  /* ── A seat tile ─────────────────────────────────── */
  const tile = (seatKey: string, label: string, compact = false) => {
    const p = inRoom.get(seatKey);
    const occupant = trial.seats.find((s) => s.seat === seatKey);
    const isAi = seatKey === "judge" && trial.ai_judge && !occupant;
    if (!p && !occupant && !isAi && compact) return null; // hide empty witness seats
    return (
      <div
        key={seatKey}
        className={`relative rounded-2xl border p-3 transition-all ${
          p?.speaking ? "border-green-500 ring-4 ring-green-500/40 bg-green-500/10" : p ? "border-outline-variant/30 bg-surface-container" : "border-dashed border-outline-variant/30 bg-surface-container-lowest opacity-60"
        }`}
      >
        <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant truncate">{label}</p>
        <p className="font-bold text-on-surface truncate flex items-center gap-1.5">
          {isAi ? (
            <>
              <Bot className="w-4 h-4 text-primary" /> AI Judge
            </>
          ) : (
            p?.name || occupant?.name || "Empty"
          )}
          {p?.isLocal && <span className="text-primary text-xs">(you)</span>}
        </p>
        <div className="flex items-center gap-1.5 mt-1 text-[11px] text-on-surface-variant">
          {p ? (
            <>
              {p.micOn ? <Mic className="w-3.5 h-3.5 text-green-600" /> : <MicOff className="w-3.5 h-3.5" />}
              {p.speaking ? <span className="font-bold text-green-600">Speaking</span> : p.canSpeak ? "May speak" : "Listening"}
              {p.hand && <Hand className="w-3.5 h-3.5 text-amber-500 ml-auto" />}
            </>
          ) : isAi ? (
            "Presiding"
          ) : occupant ? (
            "Not in the courtroom"
          ) : (
            "No one seated"
          )}
        </div>
      </div>
    );
  };
  const group = (g: SeatGroup) => defs.filter((d) => d.group === g);

  /* ── Before entering ─────────────────────────────── */
  if (courtStatus !== "connected") {
    return (
      <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 flex flex-col items-center justify-center text-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Gavel className="w-8 h-8" />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">{CASE_TYPE_LABELS[trial.case_type]} · Live courtroom</p>
          <h1 className="font-headline text-3xl font-bold mt-1">{trial.title}</h1>
          {trial.my_seat && <p className="text-on-surface-variant mt-1">You&apos;ll enter as {trial.my_seat === "audience" ? "a member of the audience" : defs.find((d) => d.key === trial.my_seat)?.label}</p>}
        </div>
        {!trial.my_seat ? (
          <Link href={`/mock-trials/${trialId}`} className="px-6 py-3 rounded-xl bg-primary text-on-primary font-bold">
            Pick a seat first
          </Link>
        ) : (
          <button
            onClick={connect}
            disabled={courtStatus === "connecting"}
            className="flex items-center gap-2 px-8 py-4 rounded-2xl bg-primary text-on-primary font-bold text-lg shadow-xl shadow-primary/30 disabled:opacity-60"
          >
            {courtStatus === "connecting" ? <Loader2 className="w-5 h-5 animate-spin" /> : <Volume2 className="w-5 h-5" />}
            {courtStatus === "connecting" ? "Entering…" : "Enter the courtroom"}
          </button>
        )}
        <p className="text-sm text-on-surface-variant max-w-md">Use headphones if you can: it keeps the audio clear for everyone. Your microphone stays off until you switch it on.</p>
        {courtError && <p className="rounded-xl bg-red-500/10 text-red-600 px-4 py-3 text-sm max-w-md">{courtError}</p>}
        <Link href={`/mock-trials/${trialId}`} className="text-sm font-bold text-on-surface-variant hover:text-primary flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to the lobby
        </Link>
      </div>
    );
  }

  /* ── In the courtroom ────────────────────────────── */
  return (
    <div className="min-h-full bg-surface text-on-surface p-4 md:p-8 pb-40">
      <div ref={audioHost} className="hidden" aria-hidden />

      {/* Header */}
      <header className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-red-500 animate-pulse" /> {trial.status === "live" ? "In session" : trial.status === "ended" ? "Adjourned" : "Courtroom open"} ·{" "}
            {CASE_TYPE_LABELS[trial.case_type]}
          </p>
          <h1 className="font-headline text-xl md:text-2xl font-bold truncate">{trial.title}</h1>
        </div>
        <button
          onClick={() => setReadRulingsAloud((v) => !v)}
          title={readRulingsAloud ? "Mute AI rulings" : "Read AI rulings aloud"}
          className="p-2.5 rounded-xl border border-outline-variant/30 text-on-surface-variant"
        >
          {readRulingsAloud ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
        <button onClick={leave} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-outline-variant/30 text-sm font-bold">
          <LogOut className="w-4 h-4" /> Leave
        </button>
      </header>

      {/* Stage + now speaking */}
      <div className="grid md:grid-cols-2 gap-3 mb-4">
        <div className="rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
            Stage {stageIndex + 1} of {stages.length}
          </p>
          <p className="font-bold text-lg">{stages[stageIndex] || "—"}</p>
          {stages[stageIndex + 1] && <p className="text-xs text-on-surface-variant">Next: {stages[stageIndex + 1]}</p>}
        </div>
        <div className={`rounded-2xl border p-4 ${speakers.length ? "bg-green-500/10 border-green-500/30" : "bg-surface-container-low border-outline-variant/20"}`}>
          <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Now speaking</p>
          <p className="font-bold text-lg truncate">
            {speakers.length ? speakers.map((s) => `${s.seatLabel} (${s.name})`).join(", ") : "Silence in court"}
          </p>
        </div>
      </div>

      {banner && (
        <button
          onClick={() => setBanner(null)}
          className={`w-full text-left mb-4 rounded-2xl px-5 py-4 flex items-start gap-3 ${
            banner.kind === "ruling" ? "bg-[#1E1838] text-white" : "bg-amber-500/15 text-amber-900 dark:text-amber-200"
          }`}
        >
          {banner.kind === "ruling" ? <Gavel className="w-5 h-5 shrink-0 text-amber-300 mt-0.5" /> : <Megaphone className="w-5 h-5 shrink-0 mt-0.5" />}
          <span className="font-serif text-lg leading-snug">{banner.text}</span>
        </button>
      )}
      {courtError && (
        <button onClick={() => setCourtError(null)} className="w-full text-left mb-4 rounded-xl bg-red-500/10 text-red-600 px-4 py-3 text-sm">
          {courtError} <span className="opacity-60">(dismiss)</span>
        </button>
      )}

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        {/* Courtroom */}
        <div className="space-y-5">
          <section>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-2 text-center">{titles.bench}</p>
            <div className="max-w-xs mx-auto">{tile("judge", defs[0].label)}</div>
          </section>
          <section className="grid grid-cols-2 gap-3">
            {(["prosecution", "defence"] as const).map((g) => (
              <div key={g} className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant">{titles[g]}</p>
                {group(g).map((d) => tile(d.key, d.label))}
              </div>
            ))}
          </section>
          <section className="grid grid-cols-2 gap-3">
            {group("officers").map((d) => tile(d.key, d.label))}
          </section>
          <section className="grid md:grid-cols-2 gap-3">
            {(["prosecution_witnesses", "defence_witnesses"] as const).map((g) => (
              <div key={g}>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-2">{titles[g]}</p>
                <div className="grid grid-cols-2 gap-2">
                  {group(g).map((d) => tile(d.key, d.label, true))}
                  {group(g).every((d) => !inRoom.get(d.key) && !trial.seats.some((s) => s.seat === d.key)) && (
                    <p className="col-span-2 text-xs text-on-surface-variant">No witnesses seated.</p>
                  )}
                </div>
              </div>
            ))}
          </section>
          <section className="rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Users className="w-4 h-4 text-primary" /> Gallery · {audience.length} listening
            </p>
            {audience.length > 0 && <p className="text-xs text-on-surface-variant mt-1 truncate">{audience.map((a) => a.name).join(", ")}</p>}
          </section>
        </div>

        {/* Side panels */}
        <aside className="space-y-4">
          {isModerator && (
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-4">
              <p className="flex items-center gap-2 font-bold text-primary">
                <Gavel className="w-4 h-4" /> {trial.ai_judge ? "Running the court for the AI Judge" : "Presiding"}
              </p>
              <div className="flex flex-wrap gap-2">
                {trial.status !== "live" && trial.status !== "ended" && (
                  <button onClick={() => setStage(null, "live")} className="px-3 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold">
                    Open the session
                  </button>
                )}
                <button onClick={() => setStage(Math.max(0, stageIndex - 1))} className="flex items-center px-3 py-2 rounded-lg border border-outline-variant/30 text-xs font-bold">
                  <ChevronLeft className="w-4 h-4" /> Stage
                </button>
                <button onClick={() => setStage(Math.min(stages.length - 1, stageIndex + 1))} className="flex items-center px-3 py-2 rounded-lg border border-outline-variant/30 text-xs font-bold">
                  Stage <ChevronRight className="w-4 h-4" />
                </button>
                <button onClick={() => moderate("revoke_all")} className="px-3 py-2 rounded-lg border border-outline-variant/30 text-xs font-bold">
                  Order! (silence all)
                </button>
                {trial.status !== "ended" && (
                  <button
                    onClick={() => confirm("Adjourn and end this trial?") && setStage(null, "ended")}
                    className="px-3 py-2 rounded-lg text-xs font-bold text-red-600 hover:bg-red-500/10"
                  >
                    End trial
                  </button>
                )}
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Raised hands ({hands.length})</p>
                {hands.length === 0 && <p className="text-xs text-on-surface-variant">No one is asking to speak.</p>}
                {hands.map((p) => (
                  <div key={p.identity} className="flex items-center gap-2 py-1.5">
                    <Hand className="w-4 h-4 text-amber-500" />
                    <span className="flex-1 text-sm truncate">
                      {p.seatLabel} <span className="text-on-surface-variant">({p.name})</span>
                    </span>
                    <button onClick={() => moderate("grant", p.identity)} className="px-2.5 py-1 rounded-lg bg-primary text-on-primary text-xs font-bold">
                      Give floor
                    </button>
                    <button onClick={() => moderate("lower_hand", p.identity)} className="px-2 py-1 rounded-lg text-xs text-on-surface-variant">
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Has the floor ({withFloor.length})</p>
                {withFloor.map((p) => (
                  <div key={p.identity} className="flex items-center gap-2 py-1.5">
                    <Mic className="w-4 h-4 text-green-600" />
                    <span className="flex-1 text-sm truncate">{p.seatLabel}</span>
                    <button onClick={() => moderate("revoke", p.identity)} className="px-2.5 py-1 rounded-lg border border-outline-variant/30 text-xs font-bold">
                      Take floor
                    </button>
                  </div>
                ))}
                <details className="mt-2">
                  <summary className="text-xs font-bold text-primary cursor-pointer">Give the floor to anyone present</summary>
                  <div className="mt-2 space-y-1">
                    {people
                      .filter((p) => !p.canSpeak && p.seat !== "audience")
                      .map((p) => (
                        <button key={p.identity} onClick={() => moderate("grant", p.identity)} className="block w-full text-left text-sm px-2 py-1.5 rounded-lg hover:bg-surface-container">
                          {p.seatLabel} ({p.name})
                        </button>
                      ))}
                  </div>
                </details>
              </div>
              {trial.ai_judge && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Ask the AI Judge to rule</p>
                  <textarea
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    rows={3}
                    placeholder="Summarise the application or objection, e.g. Defence objects: the witness is repeating what the watchman told him."
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/20 p-3 text-sm outline-none focus:border-primary/50"
                  />
                  <button onClick={askAiJudge} disabled={aiBusy || !aiQuestion.trim()} className="mt-2 w-full py-2.5 rounded-xl bg-[#1E1838] text-white text-sm font-bold disabled:opacity-50">
                    {aiBusy ? "The AI Judge is considering…" : "Get ruling (read aloud to everyone)"}
                  </button>
                </div>
              )}
            </div>
          )}

          {(trial.my_seat === "clerk" || isModerator) && (
            <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low p-4">
              <p className="flex items-center gap-2 font-bold mb-3">
                <Megaphone className="w-4 h-4 text-primary" /> Announcements
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  trial.case_type === "arbitration" ? "The tribunal is now in session." : "Silence! Court! All rise!",
                  `Calling the case: ${trial.title}.`,
                  "Appearances, please.",
                  "The witness may take the stand.",
                  "Witness discharged.",
                  trial.case_type === "arbitration" ? "The proceedings are closed." : "Court rises!",
                ].map((text) => (
                  <button
                    key={text}
                    onClick={() => send({ type: "announce", text, from: "Clerk" })}
                    className="px-3 py-2 rounded-lg bg-surface-container-high text-xs font-bold text-left"
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low p-4">
            <p className="flex items-center gap-2 font-bold mb-3">
              <ScrollText className="w-4 h-4 text-primary" /> Exhibits ({exhibits.length})
            </p>
            {exhibits.length === 0 && <p className="text-xs text-on-surface-variant mb-2">No exhibits tendered yet.</p>}
            <ul className="space-y-2 mb-3">
              {exhibits.map((e) => (
                <li key={e.id} className="text-sm">
                  <b>{e.label}</b> {e.description && <span className="text-on-surface-variant">· {e.description}</span>}
                  {e.tendered_by && <span className="block text-xs text-on-surface-variant">Tendered by {e.tendered_by}</span>}
                </li>
              ))}
            </ul>
            {(trial.my_seat === "registrar" || isModerator) && (
              <div className="space-y-2 border-t border-outline-variant/20 pt-3">
                <input
                  value={exhibitForm.description}
                  onChange={(e) => setExhibitForm({ ...exhibitForm, description: e.target.value })}
                  placeholder="Describe the exhibit, e.g. CCTV footage, High Street"
                  className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant/20 px-3 py-2 text-sm outline-none"
                />
                <select
                  value={exhibitForm.tendered_by}
                  onChange={(e) => setExhibitForm({ ...exhibitForm, tendered_by: e.target.value })}
                  className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant/20 px-3 py-2 text-sm"
                >
                  <option value="">Tendered by…</option>
                  {defs
                    .filter((d) => d.group === "prosecution" || d.group === "defence")
                    .map((d) => (
                      <option key={d.key} value={d.label}>
                        {d.label}
                      </option>
                    ))}
                </select>
                <button onClick={addExhibit} disabled={!exhibitForm.description.trim()} className="w-full py-2 rounded-lg bg-primary text-on-primary text-sm font-bold disabled:opacity-40">
                  Admit exhibit
                </button>
              </div>
            )}
          </div>

          <Link href={`/mock-trials/${trialId}`} className="flex items-center gap-2 text-sm font-bold text-on-surface-variant hover:text-primary">
            <FileText className="w-4 h-4" /> Case file and seats (lobby)
          </Link>
        </aside>
      </div>

      {/* My controls */}
      {!isAudience && me && (
        <div className="fixed left-0 md:left-64 right-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 z-30 bg-surface/95 border-t border-outline-variant/20 px-4 py-3">
          <div className="max-w-3xl mx-auto flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-on-surface-variant">You are</p>
              <p className="font-bold truncate">{me.seatLabel}</p>
            </div>
            {me.canSpeak ? (
              <button
                onClick={() => setMic(!me.micOn)}
                className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm ${me.micOn ? "bg-red-500 text-white" : "bg-primary text-on-primary"}`}
              >
                {me.micOn ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {me.micOn ? "Mute" : "Speak"}
              </button>
            ) : (
              <span className="text-xs text-on-surface-variant max-w-[9rem] text-right">The judge will give you the floor.</span>
            )}
            {!me.canSpeak && (
              <button
                onClick={() => setHand(!me.hand)}
                className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm ${me.hand ? "bg-amber-500 text-white" : "bg-surface-container-high"}`}
              >
                <Hand className="w-4 h-4" /> {me.hand ? "Lower hand" : "Raise hand"}
              </button>
            )}
          </div>
        </div>
      )}
      {isAudience && (
        <p className="mt-6 text-center text-sm text-on-surface-variant">You&apos;re listening from the gallery. Audience members can&apos;t speak during the hearing.</p>
      )}
    </div>
  );
}

