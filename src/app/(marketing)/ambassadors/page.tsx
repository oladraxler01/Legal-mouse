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

  const steps = [
    { icon: UserPlus, t: "Join", short: "Apply to be your campus ambassador.", d: "Apply to be your campus ambassador. We approve you and give you your own code." },
    { icon: Share2, t: "Share", short: "Send your link or code to law students.", d: "Send your link, code or personal flyer to law students in your school." },
    { icon: Trophy, t: "Win", short: "Top 3 when the race ends win cash.", d: `The top 3 when the race ends on ${RACE_ENDS_LABEL} win cash.` },
  ];

  return (
    <main className="bg-[#f9f9f9] text-[#1b1b1b] min-h-screen pb-16 lg:pb-24">
      <section className="bg-gradient-to-br from-[#6e00c1] to-[#4a0086] text-white">
        <div className="max-w-6xl lg:max-w-[1600px] mx-auto px-5 lg:px-[6vw] pt-28 md:pt-32 lg:pt-36 pb-8 lg:pb-16 lg:grid lg:grid-cols-[1.3fr_1fr] lg:gap-14 lg:items-center">
          <div>
            <div className="text-[11px] lg:text-xs font-extrabold tracking-[0.14em] opacity-80">LEGAL MOUSE CAMPUS RACE</div>
            <h1 className="font-headline text-[30px] md:text-5xl lg:text-[clamp(3.25rem,4.6vw,4.5rem)] font-extrabold leading-[1.05] mt-2 lg:mt-4">
              Bring your campus.<br />Win up to {naira(first)}.
            </h1>
            <p className="text-sm md:text-base lg:text-lg opacity-90 mt-3 lg:mt-5 max-w-xl leading-relaxed">
              Invite law students from your school. The three ambassadors who bring the most students win.
            </p>
            {!ended && (
              <div className="hidden lg:flex items-center gap-4 mt-8">
                <Link href="/ambassadors/apply" style={{ color: "#6e00c1" }} className="h-13 px-7 py-3.5 rounded-2xl bg-white font-extrabold whitespace-nowrap inline-flex items-center gap-2 hover:bg-white/90 transition">
                  <Megaphone className="w-5 h-5" /> Become an ambassador
                </Link>
                <Link href="/race" style={{ color: "#fff" }} className="font-bold text-sm whitespace-nowrap opacity-90 hover:opacity-100">Already one? Sign in to see your rank</Link>
              </div>
            )}
          </div>

          <div className="mt-6 lg:mt-0 lg:bg-white/10 lg:rounded-3xl lg:p-8 lg:border lg:border-white/15">
            <div className="grid grid-cols-[1fr_1.15fr_1fr] gap-2 lg:gap-3 items-end max-w-md lg:max-w-none">
              <div className="bg-white/15 rounded-2xl py-3 lg:py-6 text-center"><Medal className="w-5 h-5 lg:w-7 lg:h-7 mx-auto" /><div className="text-[10px] lg:text-xs font-extrabold tracking-wider opacity-85 mt-1">2ND</div><div className="font-headline font-extrabold text-lg lg:text-2xl">{naira(second)}</div></div>
              <div className="bg-white text-[#1b1b1b] rounded-2xl py-4 lg:py-9 text-center"><Trophy className="w-6 h-6 lg:w-9 lg:h-9 mx-auto text-[#e8a50c]" /><div className="text-[10px] lg:text-xs font-extrabold tracking-wider text-[#a36f00] mt-1">1ST</div><div className="font-headline font-extrabold text-xl lg:text-3xl text-[#6e00c1]">{naira(first)}</div></div>
              <div className="bg-white/15 rounded-2xl py-3 lg:py-6 text-center"><Medal className="w-5 h-5 lg:w-7 lg:h-7 mx-auto" /><div className="text-[10px] lg:text-xs font-extrabold tracking-wider opacity-85 mt-1">3RD</div><div className="font-headline font-extrabold text-lg lg:text-2xl">{naira(third)}</div></div>
            </div>
            <div className="flex justify-between text-xs lg:text-sm font-bold mt-5 lg:mt-7 max-w-md lg:max-w-none">
              <span>{total.toLocaleString("en-NG")} of {RACE_GOAL.toLocaleString("en-NG")} students</span>
              <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {ended ? "Ended" : "Ends"} {RACE_ENDS_LABEL}</span>
            </div>
            <div className="h-2.5 lg:h-3 rounded-full bg-white/25 overflow-hidden mt-2 max-w-md lg:max-w-none"><div className="h-full bg-white rounded-full" style={{ width: `${pct}%` }} /></div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl lg:max-w-[1600px] mx-auto px-5 lg:px-[6vw]">
        <h2 className="font-headline font-extrabold text-lg lg:text-2xl mt-7 lg:mt-14 mb-3 lg:mb-5">How it works</h2>
        <div className="grid grid-cols-3 gap-2.5 lg:gap-5">
          {steps.map(({ icon: Icon, t, short, d }, i) => (
            <div key={t} className="bg-white border border-[#eee] rounded-2xl lg:rounded-3xl p-3 lg:p-7 text-xs lg:text-[15px] leading-snug lg:leading-relaxed text-[#5b5466]">
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 lg:w-12 lg:h-12 rounded-lg lg:rounded-xl bg-[#f3e8fc] text-[#6e00c1] flex items-center justify-center"><Icon className="w-4 h-4 lg:w-6 lg:h-6" /></span>
                <span className="hidden lg:block font-headline font-extrabold text-3xl text-[#ece4f5]">0{i + 1}</span>
              </div>
              <b className="block text-[#1b1b1b] text-sm lg:text-lg mt-2 lg:mt-4 mb-0.5 lg:mb-1">{t}</b>
              <span className="lg:hidden">{short}</span>
              <span className="hidden lg:inline">{d}</span>
            </div>
          ))}
        </div>

        <div className="lg:grid lg:grid-cols-[1.4fr_1fr] lg:gap-8 lg:mt-14 lg:items-start">
          <div>
            <div className="flex items-center justify-between mt-8 lg:mt-0 mb-3 lg:mb-5">
              <h2 className="font-headline font-extrabold text-lg lg:text-2xl">Leaderboard</h2>
              <span className="text-xs font-semibold text-[#5b5466]">Live · updates every minute</span>
            </div>
            <div className="bg-white border border-[#eee] rounded-2xl lg:rounded-3xl overflow-hidden divide-y divide-[#f3f0f5]">
              {rows.length === 0 && <p className="px-4 py-6 lg:py-14 text-sm lg:text-base text-center text-[#5b5466]">The race is just starting. Be the first on the board.</p>}
              {rows.map((r) => (
                <div key={r.rank} className="flex items-center gap-3 lg:gap-4 px-4 lg:px-6 py-3 lg:py-4">
                  <Rank n={r.rank} />
                  <div className="flex-1 min-w-0"><b className="block text-sm lg:text-base truncate">{r.name}</b><span className="text-[11px] lg:text-xs text-[#5b5466]">{schoolLabel(r.school)}</span></div>
                  <span className="font-headline font-extrabold lg:text-xl text-[#6e00c1]">{r.joined}<span className="hidden lg:inline text-xs font-semibold text-[#5b5466] ml-1">joined</span></span>
                </div>
              ))}
            </div>
          </div>

          <aside className="lg:sticky lg:top-28">
            {!ended && (
              <div className="lg:bg-white lg:border lg:border-[#eee] lg:rounded-3xl lg:p-7 mt-7 lg:mt-[52px]">
                <h3 className="hidden lg:block font-headline font-extrabold text-xl">Be your campus ambassador</h3>
                <p className="hidden lg:block text-sm text-[#5b5466] mt-2 leading-relaxed">Apply in the app. Once approved you get your own code, a share link and a personal flyer with a QR code.</p>
                <Link href="/ambassadors/apply" style={{ color: "#fff" }} className="lg:mt-5 h-12 rounded-2xl bg-[#6e00c1] text-white font-extrabold flex items-center justify-center gap-2 max-w-md mx-auto lg:max-w-none">
                  <Megaphone className="w-5 h-5" /> Become an ambassador
                </Link>
                <p className="text-center text-xs font-semibold text-[#5b5466] mt-3">
                  Already one? <Link href="/race" style={{ color: "#6e00c1" }}>Sign in to see your rank</Link>
                </p>
              </div>
            )}
            <div className="mt-10 lg:mt-5 text-xs lg:text-[13px] text-[#5b5466] leading-relaxed max-w-xl mx-auto lg:max-w-none lg:bg-white lg:border lg:border-[#eee] lg:rounded-3xl lg:p-7">
              <b className="text-[#1b1b1b] lg:block lg:text-base lg:font-headline lg:font-extrabold lg:mb-2">Rules.</b> A student counts once they sign up with your code and open the app before {RACE_ENDS_LABEL}, 11:59 pm.
              Fake or repeated sign-ups are removed, and an ambassador who cheats is taken out of the race. Winners are contacted on WhatsApp and paid after checks. Legal Mouse&apos;s decision is final.
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
