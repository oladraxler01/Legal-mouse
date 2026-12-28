import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Medal, Megaphone, Share2, Trophy, UserPlus } from "lucide-react";
import { pageMeta } from "@/lib/seo";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { RACE_ENDS_LABEL, RACE_GOAL, RACE_PRIZES, naira, raceEnded, schoolLabel } from "@/lib/race";

export const metadata: Metadata = pageMeta(
  "Campus Race · Legal Mouse",
  `Become your campus ambassador. Invite law students from your school to Legal Mouse. The top 3 ambassadors win ${RACE_PRIZES.map(naira).join(", ")}.`,
  "/ambassadors",
);

export const revalidate = 60;

type Row = { rank: number; name: string; school: string; joined: number };

async function loadBoard(): Promise<{ rows: Row[]; total: number }> {
  try {
    const db = getAdminSupabase();
    const [lb, tot] = await Promise.all([db.rpc("race_leaderboard", { p_limit: 5 }), db.rpc("race_total")]);
    return { rows: (lb.data as Row[] | null) || [], total: Number(tot.data) || 0 };
  } catch {
    return { rows: [], total: 0 };
  }
}

function Rank({ n }: { n: number }) {
  const tone = n === 1 ? "bg-[#fdf3d8] text-[#a36f00]" : n === 2 ? "bg-[#eef1f4] text-[#5f6872]" : n === 3 ? "bg-[#f8ebdf] text-[#97571f]" : "bg-[#f3f0f5] text-[#5b5466]";
  return <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-extrabold ${tone}`}>{n}</span>;
}

export default async function AmbassadorsPage() {
  const { rows, total } = await loadBoard();
  const pct = Math.min(100, Math.round((total / RACE_GOAL) * 100));
  const ended = raceEnded();
  const [first, second, third] = RACE_PRIZES;

  return (
    <main className="bg-[#f9f9f9] text-[#1b1b1b] min-h-screen pb-16">
      <section className="bg-gradient-to-br from-[#6e00c1] to-[#4a0086] text-white">
        <div className="max-w-3xl mx-auto px-5 pt-28 md:pt-32 pb-8">
          <div className="text-[11px] font-extrabold tracking-[0.14em] opacity-80">LEGAL MOUSE CAMPUS RACE</div>
          <h1 className="font-headline text-[30px] md:text-5xl font-extrabold leading-[1.1] mt-2">
            Bring your campus.<br />Win up to {naira(first)}.
          </h1>
          <p className="text-sm md:text-base opacity-90 mt-3 max-w-xl leading-relaxed">
            Invite law students from your school. The three ambassadors who bring the most students win.
          </p>
          <div className="grid grid-cols-[1fr_1.15fr_1fr] gap-2 mt-6 items-end max-w-md">
            <div className="bg-white/15 rounded-2xl py-3 text-center"><Medal className="w-5 h-5 mx-auto" /><div className="text-[10px] font-extrabold tracking-wider opacity-85 mt-1">2ND</div><div className="font-headline font-extrabold text-lg">{naira(second)}</div></div>
            <div className="bg-white text-[#1b1b1b] rounded-2xl py-4 text-center"><Trophy className="w-6 h-6 mx-auto text-[#e8a50c]" /><div className="text-[10px] font-extrabold tracking-wider text-[#a36f00] mt-1">1ST</div><div className="font-headline font-extrabold text-xl text-[#6e00c1]">{naira(first)}</div></div>
            <div className="bg-white/15 rounded-2xl py-3 text-center"><Medal className="w-5 h-5 mx-auto" /><div className="text-[10px] font-extrabold tracking-wider opacity-85 mt-1">3RD</div><div className="font-headline font-extrabold text-lg">{naira(third)}</div></div>
          </div>
          <div className="flex justify-between text-xs font-bold mt-5 max-w-md">
            <span>{total.toLocaleString("en-NG")} of {RACE_GOAL.toLocaleString("en-NG")} students</span>
            <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {ended ? "Ended" : "Ends"} {RACE_ENDS_LABEL}</span>
          </div>
          <div className="h-2.5 rounded-full bg-white/25 overflow-hidden mt-2 max-w-md"><div className="h-full bg-white rounded-full" style={{ width: `${pct}%` }} /></div>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-5">
        <h2 className="font-headline font-extrabold text-lg mt-7 mb-3">How it works</h2>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { icon: UserPlus, t: "Join", d: "Apply to be your campus ambassador." },
            { icon: Share2, t: "Share", d: "Send your link or code to law students." },
            { icon: Trophy, t: "Win", d: "Top 3 when the race ends win cash." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="bg-white border border-[#eee] rounded-2xl p-3 text-xs leading-snug text-[#5b5466]">
              <span className="w-8 h-8 rounded-lg bg-[#f3e8fc] text-[#6e00c1] flex items-center justify-center"><Icon className="w-4 h-4" /></span>
              <b className="block text-[#1b1b1b] text-sm mt-2 mb-0.5">{t}</b>
              {d}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between mt-8 mb-3">
          <h2 className="font-headline font-extrabold text-lg">Leaderboard</h2>
          <span className="text-xs font-semibold text-[#5b5466]">Live · updates every minute</span>
        </div>
        <div className="bg-white border border-[#eee] rounded-2xl overflow-hidden divide-y divide-[#f3f0f5]">
          {rows.length === 0 && <p className="px-4 py-6 text-sm text-center text-[#5b5466]">The race is just starting. Be the first on the board.</p>}
          {rows.map((r) => (
            <div key={r.rank} className="flex items-center gap-3 px-4 py-3">
              <Rank n={r.rank} />
              <div className="flex-1 min-w-0"><b className="block text-sm truncate">{r.name}</b><span className="text-[11px] text-[#5b5466]">{schoolLabel(r.school)}</span></div>
              <span className="font-headline font-extrabold text-[#6e00c1]">{r.joined}</span>
            </div>
          ))}
        </div>

        {!ended && (
          <Link href="/race" style={{ color: "#fff" }} className="mt-7 h-12 rounded-2xl bg-[#6e00c1] text-white font-extrabold flex items-center justify-center gap-2 max-w-md mx-auto">
            <Megaphone className="w-5 h-5" /> Become an ambassador
          </Link>
        )}
        <p className="text-center text-xs font-semibold text-[#5b5466] mt-3">
          Already one? <Link href="/race" style={{ color: "#6e00c1" }}>Sign in to see your rank</Link>
        </p>

        <div className="mt-10 text-xs text-[#5b5466] leading-relaxed max-w-xl mx-auto">
          <b className="text-[#1b1b1b]">Rules.</b> A student counts once they sign up with your code and open the app before {RACE_ENDS_LABEL}, 11:59 pm.
          Fake or repeated sign-ups are removed, and an ambassador who cheats is taken out of the race. Winners are contacted on WhatsApp and paid after checks. Legal Mouse&apos;s decision is final.
        </div>
      </div>
    </main>
  );
}
