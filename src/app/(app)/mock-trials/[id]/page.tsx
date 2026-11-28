"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Bot, CalendarDays, Check, Clock, Copy, FileText, Gavel, Loader2, LogOut, Mic, Share2, UserCog } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { useMockTrial } from "@/lib/useMockTrial";
import SeatMap from "@/components/mockTrial/SeatMap";
import { CASE_TYPE_LABELS, formatCountdown, inviteMessage, seatLabel, seatsFor, trialTiming } from "@/lib/mockTrial";

export default function MockTrialLobbyPage() {
  const { id } = useParams();
  const router = useRouter();
  const { state, now, reload } = useMockTrial({ trialId: String(id) });
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const claimedRef = useRef(false);

  const trial = state.status === "ready" ? state.trial : null;
  const timing = trial ? trialTiming(trial.scheduled_at, trial.join_window_minutes, trial.ai_judge_after_minutes, now || undefined) : null;
  const judgeEmpty = trial ? !trial.seats.some((s) => s.seat === "judge") : false;

  // After 30 minutes with no judge, ask the server to seat the AI judge (once).
  useEffect(() => {
    if (!trial || !timing || !now || trial.ai_judge || !judgeEmpty || !timing.aiJudgeDue || claimedRef.current) return;
    claimedRef.current = true;
    createClient()
      .rpc("claim_mock_trial_ai_judge", { p_trial: trial.id })
      .then(() => reload());
  }, [trial, timing, now, judgeEmpty, reload]);

  if (state.status === "loading") {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center gap-3 text-on-surface-variant">
        <Loader2 className="w-5 h-5 animate-spin" /> Opening the trial…
      </div>
    );
  }
  if (!trial || !timing) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-4 p-8 text-center">
        <Gavel className="w-10 h-10 text-on-surface-variant/50" />
        <p className="text-lg font-bold text-on-surface">
          {state.status === "error" ? state.message : "This trial doesn't exist, or you haven't joined it yet. Use the invite link to join."}
        </p>
        <Link href="/mock-trials" className="text-primary font-bold">
          Go to mock trials
        </Link>
      </div>
    );
  }

  const link = trial.invite_code ? `${typeof window !== "undefined" ? window.location.origin : ""}/mock-trials/join/${trial.invite_code}` : null;
  const allSeats = seatsFor(trial.case_type);
  const participants = [
    ...trial.seats.map((s) => ({ ...s, label: seatLabel(trial.case_type, s.seat) })),
    ...trial.audience.map((a) => ({ seat: "audience", user_id: a.user_id, name: a.name, label: "Audience" })),
  ];

  async function leave() {
    if (!confirm("Leave this trial? Your seat will be freed for someone else.")) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("mock_trial_seats").delete().eq("trial_id", trial!.id).eq("user_id", user.id);
    router.push("/mock-trials");
  }

  async function manage(userId: string, seat: string | null) {
    const { error } = await createClient().rpc("manage_mock_trial_seat", { p_trial: trial!.id, p_user: userId, p_seat: seat });
    setNotice(error ? error.message : seat ? "Seat updated." : "Participant removed.");
    reload();
  }

  const file = trial.case_file;
  const fileRows: [string, string | null | undefined][] = file
    ? [
        ["Facts", file.facts],
        ["Parties", file.parties],
        ["Issues for determination", file.issues],
        ["Statutory provisions", file.statutes],
        ["Case law", file.case_law],
        ["Other information", file.other_info],
      ]
    : [];

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
      <Link href="/mock-trials" className="inline-flex items-center gap-2 text-sm font-bold text-on-surface-variant hover:text-primary mb-6">
        <ArrowLeft className="w-4 h-4" /> Mock trials
      </Link>

      <div className="max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">
          Trial lobby · {CASE_TYPE_LABELS[trial.case_type]}
          {trial.is_creator && " · You created this trial"}
        </p>
        <h1 className="font-headline text-3xl md:text-4xl font-bold mb-6">{trial.title}</h1>

        {notice && (
          <button onClick={() => setNotice(null)} className="w-full mb-4 text-left rounded-xl bg-primary/10 text-primary px-4 py-3 text-sm font-medium">
            {notice} <span className="opacity-60">(dismiss)</span>
          </button>
        )}

        {/* Status row */}
        <div className="grid md:grid-cols-3 gap-4 mb-6">
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4 flex gap-3">
            <CalendarDays className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Starts</p>
              <p className="font-bold">{new Date(trial.scheduled_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
              <p className="text-sm text-on-surface-variant">{timing.started ? "Started" : `in ${formatCountdown(timing.start - now)}`}</p>
            </div>
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4 flex gap-3">
            <Clock className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Joining</p>
              <p className="font-bold">{timing.joinOpen ? `Open · ${formatCountdown(timing.joinCloses - now)} left` : "Closed (audience only)"}</p>
              <p className="text-sm text-on-surface-variant">{participants.length} in the trial</p>
            </div>
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4 flex gap-3">
            {trial.ai_judge ? <Bot className="w-5 h-5 text-primary shrink-0 mt-0.5" /> : <Gavel className="w-5 h-5 text-primary shrink-0 mt-0.5" />}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Presiding</p>
              <p className="font-bold">
                {trial.ai_judge ? "AI Judge" : judgeEmpty ? "Judge's seat is empty" : trial.seats.find((s) => s.seat === "judge")?.name}
              </p>
              {!trial.ai_judge && judgeEmpty && (
                <p className="text-sm text-on-surface-variant">
                  {timing.aiJudgeDue ? "AI Judge is taking the bench…" : `AI Judge steps in ${formatCountdown(timing.aiJudgeAt - now)} from now if empty`}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* My seat + invite */}
        <div className="grid md:grid-cols-2 gap-4 mb-8">
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-primary mb-1">Your seat</p>
            <p className="text-lg font-bold mb-3">{trial.my_seat ? seatLabel(trial.case_type, trial.my_seat) : "You haven't picked a seat yet"}</p>
            <div className="flex flex-wrap gap-2">
              {trial.invite_code && (
                <Link href={`/mock-trials/join/${trial.invite_code}`} className="px-4 py-2 rounded-xl bg-primary text-on-primary text-sm font-bold">
                  {trial.my_seat ? "Change seat" : "Pick a seat"}
                </Link>
              )}
              {trial.my_seat && (
                <button onClick={leave} className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-outline-variant/30 text-sm font-bold">
                  <LogOut className="w-4 h-4" /> Leave trial
                </button>
              )}
            </div>
          </div>
          {link && (
            <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Invite link</p>
              <p className="font-mono text-xs break-all text-primary mb-3">{link}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={async () => {
                    await navigator.clipboard.writeText(inviteMessage(trial.title, trial.scheduled_at, link));
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high text-sm font-bold"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copied" : "Copy invite + rules"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(inviteMessage(trial.title, trial.scheduled_at, link))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-bold"
                >
                  <Share2 className="w-4 h-4" /> WhatsApp
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Live courtroom */}
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5 mb-10 flex flex-wrap items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Mic className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-[12rem]">
            <p className="font-bold">Live courtroom (audio)</p>
            <p className="text-sm text-on-surface-variant">
              {trial.status === "ended"
                ? "This trial has ended."
                : timing.started
                ? "The hearing is under way. Enter to listen and take part."
                : `Starts in ${formatCountdown(timing.start - now)}. You can enter early to test your microphone.`}
            </p>
          </div>
          {trial.my_seat && trial.status !== "ended" ? (
            <Link href={`/mock-trials/${trial.id}/court`} className="px-5 py-3 rounded-xl bg-primary text-on-primary font-bold text-sm">
              Enter the courtroom
            </Link>
          ) : !trial.my_seat ? (
            <span className="text-sm text-on-surface-variant">Pick a seat (or join the audience) to enter.</span>
          ) : null}
        </div>

        {/* Seat map */}
        <h2 className="font-headline text-xl font-bold mb-4">Courtroom seats</h2>
        <SeatMap caseType={trial.case_type} seats={trial.seats} audienceCount={trial.audience.length} mySeat={trial.my_seat} aiJudge={trial.ai_judge} />

        {/* Creator controls */}
        {trial.is_creator && (
          <section className="mt-10">
            <h2 className="flex items-center gap-2 font-headline text-xl font-bold mb-4">
              <UserCog className="w-5 h-5 text-primary" /> Manage participants
            </h2>
            {participants.length === 0 ? (
              <p className="text-on-surface-variant">No one has joined yet. Share the invite link.</p>
            ) : (
              <div className="space-y-2">
                {participants.map((p) => {
                  const taken = new Set(trial.seats.filter((s) => s.user_id !== p.user_id).map((s) => s.seat));
                  return (
                    <div key={p.user_id} className="flex flex-wrap items-center gap-3 rounded-xl border border-outline-variant/20 bg-surface-container-low p-3">
                      <span className="flex-1 min-w-[10rem] font-bold">{p.name}</span>
                      <select
                        value={p.seat}
                        onChange={(e) => manage(p.user_id, e.target.value)}
                        aria-label={`Seat for ${p.name}`}
                        className="bg-surface-container border border-outline-variant/20 rounded-lg px-3 py-2 text-sm"
                      >
                        {allSeats.map((s) => (
                          <option key={s.key} value={s.key} disabled={taken.has(s.key) || (s.key === "judge" && trial.ai_judge)}>
                            {s.label}
                            {taken.has(s.key) ? " (taken)" : ""}
                          </option>
                        ))}
                        <option value="audience">Audience</option>
                      </select>
                      <button
                        onClick={() => confirm(`Remove ${p.name} from this trial?`) && manage(p.user_id, null)}
                        className="px-3 py-2 rounded-lg text-sm font-bold text-red-600 hover:bg-red-500/10"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Case file */}
        {fileRows.some(([, v]) => v) && (
          <section className="mt-10">
            <h2 className="flex items-center gap-2 font-headline text-xl font-bold mb-4">
              <FileText className="w-5 h-5 text-primary" /> Case file
            </h2>
            <div className="space-y-4">
              {fileRows
                .filter(([, v]) => v)
                .map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">{label}</p>
                    <p className="whitespace-pre-wrap text-on-surface">{value}</p>
                  </div>
                ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
