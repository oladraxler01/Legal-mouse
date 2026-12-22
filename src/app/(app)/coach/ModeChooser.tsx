"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Gavel, Users } from "lucide-react";
import { createClient } from "@/lib/supabase";

/** Coach home: choose between practising alone with the AI judge or a mock trial with friends. */
export default function ModeChooser() {
  const [upcoming, setUpcoming] = useState(0);

  useEffect(() => {
    createClient()
      .rpc("my_mock_trials")
      .then(({ data, error }) => {
        if (error || !Array.isArray(data)) return;
        const cutoff = Date.now() - 3 * 3600000;
        setUpcoming(data.filter((t: { scheduled_at: string; status?: string }) => t.status !== "ended" && new Date(t.scheduled_at).getTime() >= cutoff).length);
      });
  }, []);

  const bullets = "mt-4 space-y-1.5 text-sm text-on-surface-variant list-disc pl-5 hidden md:block";

  return (
    <div className="min-h-screen bg-surface text-on-surface px-4 py-10 md:p-12 pb-32">
      <div className="max-w-5xl">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-primary">Moot Court Coach</p>
        <h1 className="font-headline text-3xl md:text-5xl font-black tracking-tight mt-2">How do you want to practise?</h1>
        <p className="text-on-surface-variant mt-3">Argue on your own before the AI judge, or run a mock trial with friends.</p>

        <div className="grid md:grid-cols-2 gap-4 md:gap-5 mt-8">
          <Link
            href="/coach?mode=ai"
            className="group flex flex-col rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/15 to-surface-container-low p-5 md:p-7 hover:border-primary/60 transition-colors"
          >
            <div className="w-12 h-12 rounded-2xl bg-primary text-on-primary flex items-center justify-center">
              <Gavel className="w-6 h-6" />
            </div>
            <h2 className="font-headline text-xl font-extrabold mt-4">Practise with AI</h2>
            <p className="text-sm text-on-surface-variant mt-2">Just you and the AI judge. Pick a case, argue it, and get your score and feedback.</p>
            <ul className={bullets}>
              <li>Start any time, on your own</li>
              <li>Voice or text</li>
              <li>Instant judgment and score</li>
            </ul>
            <span className="mt-5 md:mt-auto md:pt-6 flex items-center justify-center gap-2 bg-gradient-to-br from-primary to-primary-container text-on-primary font-bold text-sm py-3 rounded-xl">
              Start practising <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <Link
            href="/mock-trials"
            className="group relative flex flex-col rounded-3xl border border-outline-variant/20 bg-surface-container-low p-5 md:p-7 hover:border-primary/40 transition-colors"
          >
            {upcoming > 0 && (
              <span className="absolute top-5 right-5 text-[11px] font-bold rounded-full px-2.5 py-1 bg-green-500/15 text-green-600 dark:text-green-400">
                {upcoming} upcoming
              </span>
            )}
            <div className="w-12 h-12 rounded-2xl bg-surface-container-high border border-outline-variant/30 text-primary flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <h2 className="font-headline text-xl font-extrabold mt-4">Mock trial with friends</h2>
            <p className="text-sm text-on-surface-variant mt-2">Book a courtroom, share the invite link, and argue live with friends in real roles.</p>
            <ul className={bullets}>
              <li>Judge, counsel, witnesses, clerk</li>
              <li>Schedule it and invite people</li>
              <li>Live audio courtroom</li>
            </ul>
            <span className="mt-5 md:mt-auto md:pt-6 flex items-center justify-center gap-2 border border-primary/40 text-primary font-bold text-sm py-3 rounded-xl">
              Open mock trials <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
