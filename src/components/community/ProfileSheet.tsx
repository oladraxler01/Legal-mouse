"use client";

import { useEffect, useState } from "react";
import { Flame, Loader2, Lock, X } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { achievementsFor } from "@/lib/achievements";

const EVT = "lm-profile";

/** Opens someone's public profile (name, year, streak and achievements only). */
export function showProfile(userId: string | null | undefined) {
  if (userId) window.dispatchEvent(new CustomEvent(EVT, { detail: userId }));
}

/** A student's name in Community that opens their public profile. Safe to use inside links. */
export function ProfileName({ userId, children, className = "" }: { userId: string | null | undefined; children: React.ReactNode; className?: string }) {
  if (!userId) return <span className={className}>{children}</span>;
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        showProfile(userId);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          showProfile(userId);
        }
      }}
      className={`cursor-pointer underline decoration-primary/30 underline-offset-[3px] hover:decoration-primary ${className}`}
    >
      {children}
    </span>
  );
}

type Pub = { full_name: string | null; year_of_study: string | null; current_streak: number | null; longest_streak: number | null; contributions: number | null; answers_given: number | null; cases_reviewed: number | null };

export default function ProfileSheet() {
  const [id, setId] = useState<string | null>(null);
  const [data, setData] = useState<{ for: string; p: Pub | null } | null>(null);

  useEffect(() => {
    const on = (e: Event) => setId((e as CustomEvent<string>).detail);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    const db = createClient();
    // Only what a public profile shows: never email, school or student ID.
    db.rpc("public_profiles", { p_ids: [id] }).then(async ({ data: rows, error }) => {
      let p = ((rows as Pub[] | null) || [])[0] || null;
      if (error) {
        const own = await db.from("profiles").select("full_name, year_of_study, current_streak, longest_streak, contributions, answers_given, cases_reviewed").eq("id", id).maybeSingle();
        p = (own.data as Pub) || null;
      }
      if (alive) setData({ for: id, p });
    });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setId(null);
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [id]);

  if (!id) return null;
  const p = data?.for === id ? data.p : undefined;
  const name = p?.full_name?.trim() || "Legal Mouse student";
  const streak = p?.current_streak || 0;
  const best = Math.max(p?.longest_streak || 0, streak);

  return (
    <div className="fixed inset-0 z-[10030] flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-label={`${name}'s profile`}>
      <div className="absolute inset-0 bg-black/45" onClick={() => setId(null)} />
      <div className="relative w-full md:max-w-sm bg-surface-container-lowest rounded-t-[28px] md:rounded-[28px] px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:pb-6 shadow-2xl animate-in slide-in-from-bottom-4 fade-in">
        <div className="w-10 h-1 rounded-full bg-outline-variant/50 mx-auto mb-4 md:hidden" />
        <button onClick={() => setId(null)} aria-label="Close" className="absolute right-4 top-4 w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        {p === undefined ? (
          <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : p === null ? (
          <p className="py-14 text-center text-sm text-on-surface-variant">This profile isn&apos;t available.</p>
        ) : (
          <>
            <div className="w-[72px] h-[72px] rounded-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-headline font-extrabold text-3xl flex items-center justify-center mx-auto mb-2.5">
              {name.charAt(0).toUpperCase()}
            </div>
            <p className="text-center font-headline font-extrabold text-xl text-on-surface">{name}</p>
            {p.year_of_study && (
              <p className="text-center mt-1.5">
                <span className="text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary px-3 py-1 rounded-full">{p.year_of_study}</span>
              </p>
            )}

            <div className="flex items-center gap-3 bg-orange-50 dark:bg-orange-500/10 border border-orange-200/70 dark:border-orange-500/20 rounded-2xl px-4 py-3 mt-4 mb-3">
              <span className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-500/20 text-orange-600 flex items-center justify-center"><Flame className="w-5 h-5" /></span>
              <div>
                <b className="block font-headline text-lg text-on-surface">{streak}-day streak</b>
                <small className="text-xs text-on-surface-variant">Best: {best} {best === 1 ? "day" : "days"}</small>
              </div>
            </div>

            <p className="text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-on-surface-variant/70 mb-2">Achievements</p>
            <div className="grid grid-cols-2 gap-2">
              {achievementsFor({ contributions: p.contributions || 0, answers_given: p.answers_given || 0, longest_streak: best, cases_reviewed: p.cases_reviewed || 0 }).map((a) => (
                <div key={a.id} className={`flex items-center gap-2.5 border border-outline-variant/20 rounded-2xl p-2.5 ${a.active ? "" : "opacity-40 grayscale"}`}>
                  <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0"><a.icon className="w-4 h-4" /></span>
                  <span className="min-w-0">
                    <b className="block text-xs text-on-surface">{a.label}</b>
                    <small className="block text-[10.5px] font-bold text-primary truncate">{a.value}</small>
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-on-surface-variant/70 text-center mt-4 flex items-center justify-center gap-1.5">
              <Lock className="w-3 h-3" /> Only name, year, streak and achievements are shown
            </p>
          </>
        )}
      </div>
    </div>
  );
}
