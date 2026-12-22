"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Gavel, Plus, Users } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { CASE_TYPE_LABELS, seatLabel, type TrialCaseType } from "@/lib/mockTrial";

interface MyTrial {
  id: string;
  title: string;
  case_type: TrialCaseType;
  scheduled_at: string;
  status: string;
  is_creator: boolean;
  my_seat: string | null;
  people: number;
}

export default function MockTrialsPage() {
  const [trials, setTrials] = useState<MyTrial[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviteInput, setInviteInput] = useState("");
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    createClient()
      .rpc("my_mock_trials")
      .then(({ data, error }) => {
        setNowMs(Date.now());
        if (error) {
          setError(error.code === "PGRST202" ? "Mock trials will work once the mock trial database update has been run." : error.message);
          setTrials([]);
        } else setTrials((data as MyTrial[]) || []);
      });
  }, []);

  const upcoming = (trials || []).filter((t) => new Date(t.scheduled_at).getTime() >= nowMs - 3 * 3600000);
  const past = (trials || []).filter((t) => new Date(t.scheduled_at).getTime() < nowMs - 3 * 3600000);
  const code = inviteInput.trim().split("/").filter(Boolean).pop();

  const TrialCard = ({ t }: { t: MyTrial }) => (
    <Link
      href={`/mock-trials/${t.id}`}
      className="flex flex-wrap items-center gap-4 rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5 hover:border-primary/40 transition-colors"
    >
      <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <Gavel className="w-6 h-6" />
      </div>
      <div className="flex-1 min-w-[12rem]">
        <p className="font-bold text-on-surface">{t.title}</p>
        <p className="text-sm text-on-surface-variant flex flex-wrap items-center gap-x-3">
          <span className="flex items-center gap-1">
            <CalendarDays className="w-3.5 h-3.5" />
            {new Date(t.scheduled_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </span>
          <span className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> {t.people}
          </span>
          <span>{CASE_TYPE_LABELS[t.case_type]}</span>
        </p>
      </div>
      <span className="text-xs font-bold px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant">
        {t.my_seat ? seatLabel(t.case_type, t.my_seat) : t.is_creator ? "Creator, no seat yet" : "Joined"}
      </span>
    </Link>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
      <header className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <Link href="/coach" className="inline-flex items-center gap-1 text-sm font-bold text-primary mb-4">← Coach</Link>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-primary mb-1">Mock trial with friends</p>
          <h1 className="font-headline text-4xl font-bold mb-2">Mock Trials</h1>
          <p className="text-on-surface-variant">Schedule live hearings and take a role: judge, counsel, witness, clerk, registrar or audience.</p>
        </div>
        <Link href="/mock-trials/new" className="flex items-center gap-2 bg-primary text-on-primary px-5 py-3 rounded-xl font-bold shadow-lg shadow-primary/20">
          <Plus className="w-5 h-5" /> New mock trial
        </Link>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code) window.location.href = `/mock-trials/join/${code}`;
        }}
        className="flex gap-3 mb-10 max-w-2xl"
      >
        <input
          value={inviteInput}
          onChange={(e) => setInviteInput(e.target.value)}
          placeholder="Got an invite link? Paste it here"
          className="flex-1 bg-surface-container-low border border-outline-variant/20 rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm"
        />
        <button type="submit" disabled={!code} className="px-5 py-3 rounded-xl bg-primary/10 text-primary font-bold text-sm disabled:opacity-40">
          Join
        </button>
      </form>

      {error && <p className="mb-6 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 px-4 py-3 text-sm">{error}</p>}

      {trials === null ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-20 rounded-2xl bg-surface-container-low animate-pulse" />
          ))}
        </div>
      ) : trials.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-outline-variant/30 p-10 text-center text-on-surface-variant">
          <Gavel className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="font-serif italic text-lg mb-4">You haven&apos;t created or joined any mock trials yet.</p>
          <Link href="/mock-trials/new" className="inline-flex items-center gap-2 bg-primary text-on-primary px-5 py-3 rounded-xl font-bold">
            <Plus className="w-4 h-4" /> Create your first mock trial
          </Link>
        </div>
      ) : (
        <div className="space-y-10">
          {upcoming.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-3">Upcoming and live</h2>
              <div className="space-y-3">
                {upcoming
                  .slice()
                  .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
                  .map((t) => (
                    <TrialCard key={t.id} t={t} />
                  ))}
              </div>
            </section>
          )}
          {past.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-3">Past</h2>
              <div className="space-y-3">
                {past.map((t) => (
                  <TrialCard key={t.id} t={t} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
