"use client";

// "Take a peek inside": tabbed, auto-advancing mini demos of each feature.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { AlertTriangle, Bot, BookOpenCheck, Check, Gavel, GraduationCap, Landmark, Mic, Search, UsersRound } from "lucide-react";
import { Typewriter } from "./fx";

const TABS = [
  { id: "supervisor", icon: GraduationCap, label: "Project Supervisor", blurb: "Chapter-by-chapter feedback that follows the NALT guide, then a mock viva before your real one." },
  { id: "trials", icon: Landmark, label: "Live Mock Trials", blurb: "Pick a seat, invite classmates and argue live with audio in a virtual courtroom." },
  { id: "coach", icon: Gavel, label: "Moot Court Coach", blurb: "An AI judge interrupts, questions you and scores your submissions." },
  { id: "assistant", icon: Bot, label: "AI Legal Assistant", blurb: "Clear answers on Nigerian law, pointing you to the section or case." },
  { id: "library", icon: BookOpenCheck, label: "Notes & Authorities", blurb: "Search cases, statutes and summary notes in seconds." },
  { id: "groups", icon: UsersRound, label: "Study Groups", blurb: "Private groups with chat and voice notes for your study circle." },
] as const;

const DURATION = 6500;
const ease = [0.22, 1, 0.36, 1] as const;

function Window({ title, live, children }: { title: string; live?: boolean; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-zinc-950 border border-outline-variant/20 shadow-2xl shadow-primary/10 overflow-hidden h-full flex flex-col">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-outline-variant/15 bg-surface-container-low">
        <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
        <span className="ml-2 text-xs font-bold text-on-surface-variant truncate">{title}</span>
        {live && (
          <span className="ml-auto flex items-center gap-1.5 text-[10px] font-extrabold text-red-500">
            <motion.span className="w-2 h-2 rounded-full bg-red-500" animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 1.2, repeat: Infinity }} /> LIVE
          </span>
        )}
      </div>
      <div className="p-5 flex-1">{children}</div>
    </div>
  );
}

const pop = (delay: number) => ({ initial: { opacity: 0, y: 12, scale: 0.97 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { delay, duration: 0.45, ease } });

function SupervisorDemo() {
  const score = 78;
  const C = 2 * Math.PI * 34;
  const checks: [boolean, string][] = [
    [true, "Research questions match your objectives"],
    [true, "Literature review covers the leading authorities"],
    [false, "Footnote 14: cite as (2019) 4 NWLR (Pt 1660) 1, NALT style"],
    [false, "Chapter 2.3 restates 2.1. Merge or cut"],
  ];
  return (
    <Window title="Chapter 2 · Literature Review">
      <div className="flex items-center gap-5 mb-5">
        <div className="relative w-20 h-20 shrink-0">
          <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
            <circle cx="40" cy="40" r="34" className="stroke-surface-container-high" strokeWidth="8" fill="none" />
            <motion.circle cx="40" cy="40" r="34" stroke="#7f22ce" strokeWidth="8" fill="none" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - score / 100) }} transition={{ duration: 1.4, ease }} />
          </svg>
          <motion.span className="absolute inset-0 flex items-center justify-center font-headline text-xl font-extrabold text-on-surface" {...pop(0.6)}>{score}%</motion.span>
        </div>
        <div>
          <p className="font-bold text-on-surface">Good draft, two fixes left</p>
          <p className="text-xs text-on-surface-variant">Reviewed against NALT 3rd edition</p>
        </div>
      </div>
      <div className="space-y-2">
        {checks.map(([ok, t], i) => (
          <motion.div key={t} {...pop(0.5 + i * 0.35)} className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm ${ok ? "bg-green-500/10 text-green-800 dark:text-green-300" : "bg-amber-500/10 text-amber-800 dark:text-amber-300"}`}>
            {ok ? <Check className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />} {t}
          </motion.div>
        ))}
      </div>
    </Window>
  );
}

function TrialsDemo() {
  const seats = [
    ["Judge", "AO", "col-span-3"],
    ["Prosecution", "CK", ""],
    ["Witness", "TB", ""],
    ["Defence", "EN", ""],
    ["Clerk", "FM", ""],
    ["Audience", "+12", ""],
    ["Audience", "", ""],
  ];
  return (
    <Window title="State v. Bello · Moot 3" live>
      <div className="grid grid-cols-3 gap-2.5">
        {seats.map(([role, who, span], i) => (
          <motion.div key={i} {...pop(0.15 + i * 0.22)} className={`rounded-xl border px-3 py-3 text-center ${span} ${who ? "border-primary/30 bg-primary/5" : "border-dashed border-outline-variant/40"}`}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">{role}</p>
            {who ? (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.35 + i * 0.22, type: "spring", stiffness: 400, damping: 15 }} className="mx-auto mt-1.5 w-9 h-9 rounded-full bg-gradient-to-br from-primary to-fuchsia-500 text-white text-xs font-bold flex items-center justify-center">
                {who}
              </motion.div>
            ) : (
              <p className="mt-2.5 text-xs font-bold text-primary">Take seat</p>
            )}
          </motion.div>
        ))}
      </div>
      <motion.div {...pop(1.9)} className="mt-4 flex items-center gap-3 rounded-xl bg-surface-container-low px-3 py-2.5">
        <Mic className="w-4 h-4 text-primary" />
        <span className="text-xs text-on-surface-variant">Prosecution is speaking</span>
        <div className="ml-auto flex items-stretch gap-0.5 h-4">
          {[0, 1, 2, 3, 4].map((b) => (
            <motion.span key={b} className="w-1 h-full rounded-full bg-primary origin-bottom" animate={{ scaleY: [0.3, 1, 0.45, 0.8, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: b * 0.12 }} />
          ))}
        </div>
      </motion.div>
    </Window>
  );
}

function Bubble({ who, me, children, delay }: { who: string; me?: boolean; children: React.ReactNode; delay: number }) {
  return (
    <motion.div {...pop(delay)} className={`flex ${me ? "justify-end" : ""}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${me ? "bg-primary text-white rounded-br-md" : "bg-surface-container-low text-on-surface rounded-bl-md"}`}>
        <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${me ? "text-white/70" : "text-primary"}`}>{who}</p>
        {children}
      </div>
    </motion.div>
  );
}

function CoachDemo() {
  return (
    <Window title="Moot Court Coach · Round 2">
      <div className="space-y-3">
        <Bubble who="The Bench" delay={0.2}><Typewriter text="Counsel, what is your authority for saying the appellant lacks locus standi?" delay={0.4} /></Bubble>
        <Bubble who="You" me delay={2.1}>My Lord, I rely on Adesanya v President of the Federal Republic of Nigeria (1981)…</Bubble>
        <motion.div {...pop(3.1)} className="rounded-xl border border-outline-variant/20 p-3">
          <div className="flex justify-between text-xs font-bold mb-1.5"><span className="text-on-surface-variant">Persuasiveness</span><span className="text-primary">8.5 / 10</span></div>
          <div className="h-2 rounded-full bg-surface-container-high overflow-hidden"><motion.div className="h-full bg-gradient-to-r from-primary to-fuchsia-500" initial={{ width: 0 }} animate={{ width: "85%" }} transition={{ delay: 3.3, duration: 1, ease }} /></div>
        </motion.div>
      </div>
    </Window>
  );
}

function AssistantDemo() {
  return (
    <Window title="AI Legal Assistant">
      <div className="space-y-3">
        <Bubble who="You" me delay={0.2}>How long can the police hold a suspect before taking them to court?</Bubble>
        <Bubble who="Legal Mouse" delay={1}>
          <Typewriter
            speed={0.012}
            delay={1.2}
            text="Under section 35(4) and (5) of the 1999 Constitution, an arrested person must be brought before a court within a reasonable time: one day where there is a court within 40 km, otherwise two days or longer if the court considers it reasonable."
          />
        </Bubble>
        <motion.div {...pop(4.4)} className="flex gap-2 flex-wrap">
          {["CFRN 1999, s 35(4)–(5)", "Fundamental rights"].map((t) => <span key={t} className="text-[11px] font-bold rounded-full bg-primary/10 text-primary px-2.5 py-1">{t}</span>)}
        </motion.div>
      </div>
    </Window>
  );
}

function LibraryDemo() {
  const results = [
    ["Case", "Adesanya v President of FRN (1981) 5 SC 112", "Locus standi: sufficient interest test"],
    ["Case", "Fawehinmi v Akilu (1987) 4 NWLR (Pt 67) 797", "Private prosecution and standing"],
    ["Note", "Constitutional Law · Locus Standi", "Summary note, 6 min read"],
  ];
  return (
    <Window title="Authorities">
      <div className="flex items-center gap-2 rounded-xl border border-primary/40 ring-4 ring-primary/10 px-3 py-2.5 mb-4">
        <Search className="w-4 h-4 text-primary" />
        <Typewriter text="locus standi" speed={0.07} className="text-sm text-on-surface" />
        <motion.span className="w-px h-4 bg-primary" animate={{ opacity: [1, 0, 1] }} transition={{ duration: 0.9, repeat: Infinity }} />
      </div>
      <div className="space-y-2">
        {results.map(([kind, t, d], i) => (
          <motion.div key={t} {...pop(1.1 + i * 0.25)} className="rounded-xl bg-surface-container-low px-3 py-2.5">
            <span className={`text-[10px] font-extrabold uppercase tracking-wider ${kind === "Case" ? "text-primary" : "text-green-600"}`}>{kind}</span>
            <p className="text-sm font-bold text-on-surface leading-snug">{t}</p>
            <p className="text-xs text-on-surface-variant">{d}</p>
          </motion.div>
        ))}
      </div>
    </Window>
  );
}

function GroupsDemo() {
  return (
    <Window title="LAW 401 · Land Law squad">
      <div className="space-y-3">
        <Bubble who="Tobi" delay={0.2}>Who has the note on the Land Use Act, s 22 consent?</Bubble>
        <Bubble who="Ada" delay={1}>Just pinned it 📌 Also recorded a quick summary:</Bubble>
        <motion.div {...pop(1.7)} className="flex items-center gap-3 rounded-2xl bg-surface-container-low px-4 py-3 max-w-[85%]">
          <span className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center"><Mic className="w-4 h-4" /></span>
          <div className="flex items-center gap-0.5 h-6 flex-1">
            {Array.from({ length: 26 }, (_, b) => (
              <motion.span key={b} className="flex-1 h-full rounded-full bg-primary/60" initial={{ scaleY: 0.15 }} animate={{ scaleY: [0.15, (30 + ((b * 37) % 70)) / 100, 0.2] }} transition={{ delay: 1.9 + b * 0.03, duration: 1.2, repeat: Infinity, repeatType: "mirror" }} />
            ))}
          </div>
          <span className="text-xs font-bold text-on-surface-variant">0:42</span>
        </motion.div>
        <Bubble who="You" me delay={2.6}>Legend 🙌 Revision call at 8?</Bubble>
      </div>
    </Window>
  );
}

const DEMOS: Record<(typeof TABS)[number]["id"], () => React.ReactElement> = {
  supervisor: SupervisorDemo,
  trials: TrialsDemo,
  coach: CoachDemo,
  assistant: AssistantDemo,
  library: LibraryDemo,
  groups: GroupsDemo,
};

export default function FeaturePeek() {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(false);
  // Only play while on screen, so nothing animates in the background while people scroll elsewhere.
  const box = useRef<HTMLDivElement>(null);
  const onScreen = useInView(box, { margin: "-80px" });
  // Mount the demo just before it scrolls into view and keep it, so the page never jumps.
  const seen = useInView(box, { once: true, margin: "300px" });
  const paused = hover || !onScreen;
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % TABS.length), DURATION);
    return () => clearTimeout(t);
  }, [active, paused]);
  const tab = TABS[active];
  const Demo = DEMOS[tab.id];

  return (
    <div ref={box} className="grid lg:grid-cols-[0.9fr_1.1fr] gap-8 lg:gap-12 items-center" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="flex lg:flex-col gap-2 overflow-x-auto pb-2 lg:pb-0 -mx-6 px-6 lg:mx-0 lg:px-0 snap-x">
        {TABS.map((t, i) => {
          const on = i === active;
          return (
            <button key={t.id} onClick={() => setActive(i)} className={`relative snap-start shrink-0 lg:shrink text-left rounded-2xl px-4 py-3.5 lg:p-5 transition-colors ${on ? "bg-surface-container-lowest shadow-lg shadow-primary/5" : "hover:bg-surface-container-lowest/60"}`}>
              {on && <motion.span layoutId="peek-active" className="absolute inset-0 rounded-2xl border border-primary/30" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <div className="relative flex items-center gap-3">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${on ? "bg-primary text-white" : "bg-primary/10 text-primary"}`}><t.icon className="w-5 h-5" /></span>
                <span className="font-headline font-bold text-on-surface whitespace-nowrap">{t.label}</span>
              </div>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease }} className="relative hidden lg:block overflow-hidden text-sm text-on-surface-variant leading-relaxed pl-[3.25rem]">
                    <span className="block pt-2">{t.blurb}</span>
                  </motion.p>
                )}
              </AnimatePresence>
              {on && (
                <span className="absolute left-4 right-4 lg:left-5 lg:right-5 bottom-1.5 h-0.5 rounded-full bg-primary/10 overflow-hidden">
                  <motion.span key={`${active}-${paused}`} className="block h-full bg-primary origin-left" initial={{ scaleX: 0 }} animate={{ scaleX: paused ? 0 : 1 }} transition={{ duration: paused ? 0.2 : DURATION / 1000, ease: "linear" }} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="relative min-h-[23rem]">
        <div className="absolute -inset-6 bg-gradient-to-br from-primary/20 via-fuchsia-400/10 to-transparent blur-3xl rounded-full" aria-hidden />
        <AnimatePresence mode="wait">
          <motion.div key={tab.id} className="relative h-full" initial={{ opacity: 0, y: 20, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.98 }} transition={{ duration: 0.4, ease }}>
            {seen ? <Demo /> : <div className="h-[23rem]" />}
          </motion.div>
        </AnimatePresence>
        <p className="lg:hidden relative mt-4 text-sm text-on-surface-variant text-center">{tab.blurb}</p>
      </div>
    </div>
  );
}
