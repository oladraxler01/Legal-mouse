"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, Clock, Gavel, Loader2, ScrollText } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { useMockTrial } from "@/lib/useMockTrial";
import SeatMap from "@/components/mockTrial/SeatMap";
import { CASE_TYPE_LABELS, MOCK_TRIAL_RULES, formatCountdown, seatLabel, trialTiming } from "@/lib/mockTrial";

export default function JoinMockTrialPage() {
  const { code } = useParams();
  const router = useRouter();
  const { state, now, reload } = useMockTrial({ code: String(code) });
  const [busySeat, setBusySeat] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (state.status === "loading") {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center gap-3 text-on-surface-variant">
        <Loader2 className="w-5 h-5 animate-spin" /> Opening the invitation…
      </div>
    );
  }
  if (state.status !== "ready") {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-4 p-8 text-center">
        <Gavel className="w-10 h-10 text-on-surface-variant/50" />
        <p className="text-lg font-bold text-on-surface">
          {state.status === "not-found" ? "This mock trial invite link isn't valid." : state.message}
        </p>
        <Link href="/mock-trials" className="text-primary font-bold">
          Go to mock trials
        </Link>
      </div>
    );
  }

  const trial = state.trial;
  const timing = trialTiming(trial.scheduled_at, trial.join_window_minutes, trial.ai_judge_after_minutes, now || undefined);
  const ended = trial.status === "ended" || trial.status === "cancelled";
  const seatsClosed = !timing.joinOpen || ended;

  async function pick(seat: string) {
    setBusySeat(seat);
    setError(null);
    const { data, error } = await createClient().rpc("take_mock_trial_seat", { p_code: String(code), p_seat: seat });
    setBusySeat(null);
    if (error) {
      setError(error.message);
      reload();
      return;
    }
    router.push(`/mock-trials/${data}`);
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
      <div className="max-w-4xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">Mock trial invitation · {CASE_TYPE_LABELS[trial.case_type]}</p>
        <h1 className="font-headline text-3xl md:text-4xl font-bold mb-2">{trial.title}</h1>
        <p className="text-on-surface-variant mb-6">Organised by {trial.creator_name}</p>

        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4 flex gap-3">
            <CalendarDays className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Starts</p>
              <p className="font-bold">{new Date(trial.scheduled_at).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}</p>
              <p className="text-sm text-on-surface-variant">{timing.started ? "In progress" : `in ${formatCountdown(timing.start - now)}`}</p>
            </div>
          </div>
          <div className={`rounded-2xl border p-4 flex gap-3 ${seatsClosed ? "bg-red-500/5 border-red-500/20" : "bg-green-500/5 border-green-500/20"}`}>
            <Clock className={`w-5 h-5 shrink-0 mt-0.5 ${seatsClosed ? "text-red-500" : "text-green-600"}`} />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Joining</p>
              {ended ? (
                <p className="font-bold">This trial has ended</p>
              ) : seatsClosed ? (
                <>
                  <p className="font-bold">Closed for courtroom seats</p>
                  <p className="text-sm text-on-surface-variant">You can still join the audience.</p>
                </>
              ) : (
                <>
                  <p className="font-bold">Open</p>
                  <p className="text-sm text-on-surface-variant">Seats close in {formatCountdown(timing.joinCloses - now)} (25 minutes after the start).</p>
                </>
              )}
            </div>
          </div>
        </div>

        {trial.my_seat && (
          <div className="rounded-2xl bg-primary/10 border border-primary/30 p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="font-bold text-primary">You&apos;re in this trial as {seatLabel(trial.case_type, trial.my_seat)}. Pick another seat below to switch.</p>
            <Link href={`/mock-trials/${trial.id}`} className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-xl font-bold text-sm">
              Go to the lobby <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {error && <p className="mb-4 rounded-xl bg-red-500/10 text-red-600 px-4 py-3 text-sm font-medium">{error}</p>}

        <h2 className="font-headline text-xl font-bold mb-4">Choose your seat</h2>
        <SeatMap
          caseType={trial.case_type}
          seats={trial.seats}
          audienceCount={trial.audience.length}
          mySeat={trial.my_seat}
          aiJudge={trial.ai_judge}
          onPick={ended ? undefined : pick}
          seatsClosed={seatsClosed}
          busySeat={busySeat}
        />

        <details className="mt-8 rounded-2xl border border-outline-variant/20 p-5" open={!trial.my_seat}>
          <summary className="flex items-center gap-2 font-bold cursor-pointer">
            <ScrollText className="w-4 h-4 text-primary" /> Rules of Legal Mouse mock trials
          </summary>
          <ol className="list-decimal ml-5 mt-3 space-y-2 text-sm text-on-surface-variant">
            {MOCK_TRIAL_RULES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </details>
      </div>
    </div>
  );
}
