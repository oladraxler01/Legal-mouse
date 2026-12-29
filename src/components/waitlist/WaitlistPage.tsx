"use client";

import { useEffect, useRef, useState } from "react";
import { currentRefCode } from "@/lib/refCode";
import { LAW_SCHOOLS, schoolOption } from "@/lib/race";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  BookOpenCheck,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Gavel,
  GraduationCap,
  Landmark,
  Loader2,
  LogIn,
  MailCheck,
  MessageCircle,
  Plus,
  Rocket,
  Scale,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  UsersRound,
} from "lucide-react";
import FeaturePeek from "./FeaturePeek";
import { Confetti, CountUp, Marquee, Reveal, SpotlightCard, WordRotator } from "./fx";

const FEATURES = [
  { icon: GraduationCap, title: "Project Supervisor", text: "AI supervision for your final-year project: chapter-by-chapter reviews, NALT citation checks, a mock viva Defence Room and a final audit before you submit. Your lecturer can follow along too." },
  { icon: Landmark, title: "Live Mock Trials", text: "Schedule a trial, invite classmates, pick your seat as judge, counsel or witness, and argue live with audio in a virtual courtroom." },
  { icon: Gavel, title: "Moot Court Coach", text: "Practise oral advocacy against an AI judge who interrupts, questions you and scores your submissions, like the real thing." },
  { icon: Bot, title: "AI Legal Assistant", text: "Ask questions on Nigerian law and get clear explanations, grounded in statutes and cases rather than guesswork." },
  { icon: BookOpenCheck, title: "Notes, Authorities & Templates", text: "Summary notes by course, a library of cases and statutes, Black's Law Dictionary and ready-to-use legal templates in one place." },
  { icon: UsersRound, title: "Study Groups & Community", text: "Private study groups with chat and voice notes, and a community where law students ask and answer questions." },
];

const STEPS = [
  { icon: CheckCircle2, title: "You're on the list", text: "You get your place in line straight away, plus a confirmation email. No payment, no commitment." },
  { icon: BellRing, title: "Early access invites", text: "We open Legal Mouse in waves. Waitlist members are invited first with a personal sign-up link by email." },
  { icon: Star, title: "Founding-member benefits", text: "Early access to new features, priority support, and a direct say in what we build next for law students." },
  { icon: Rocket, title: "Public launch", text: "By launch day you'll already know your way around, ahead of your classmates." },
];

const FAQ = [
  { q: "Who is Legal Mouse for?", a: "Nigerian law students from 100 Level to Law School, and the lecturers who supervise them. Legal practitioners who want a sharper research and drafting tool are welcome too." },
  { q: "Does it cost anything to join the waitlist?", a: "No. Joining is free. Most of Legal Mouse is free to use; a few advanced tools, like Project Supervisor, are paid, and waitlist members hear about founding-member offers first." },
  { q: "When will I get access?", a: "Invites go out in waves, starting with the earliest sign-ups. You'll get an email with your personal sign-up link the moment your access is ready." },
  { q: "Is it built for Nigerian law?", a: "Yes. Notes, authorities and templates follow Nigerian law, and project feedback follows the NALT citation guide used by Nigerian law faculties." },
  { q: "Will you spam me?", a: "No. We only write about your access and important updates, and you can ask to be removed at any time." },
];

const SUBJECTS = ["Constitutional Law", "Criminal Law", "Law of Contract", "Land Law", "Equity & Trusts", "Law of Evidence", "Commercial Law", "Company Law", "Jurisprudence", "Law of Torts", "Civil Procedure", "Criminal Procedure", "Family Law", "Legal Drafting", "Professional Ethics", "International Law"];

const INTERESTS = ["Project Supervisor", "Mock Trials", "Moot Court Coach", "AI Legal Assistant", "Notes & Authorities", "Study Groups"];
const ROLES = [
  { id: "student", label: "Law student" },
  { id: "lecturer", label: "Lecturer" },
  { id: "lawyer", label: "Lawyer" },
  { id: "other", label: "Other" },
];
const LEVELS = ["100 Level", "200 Level", "300 Level", "400 Level", "500 Level (final year)", "Law School", "Graduate"];
const HEARD = ["WhatsApp", "Instagram", "X (Twitter)", "TikTok", "A friend or classmate", "My lecturer", "Google", "Other"];

const ease = [0.22, 1, 0.36, 1] as const;
const field = "w-full rounded-xl border border-outline-variant/40 bg-white dark:bg-zinc-900 px-4 py-3 text-sm text-on-surface outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all";
const shareText = "I just joined the Legal Mouse waitlist: the all-in-one platform for Nigerian law students (AI project supervision, live mock trials, moot court coaching). Join here:";
const shareUrl = `${(process.env.NEXT_PUBLIC_SITE_URL || "https://legal-mouse.vercel.app").replace(/\/$/, "")}/waitlist`;

const scrollToForm = () => document.getElementById("join")?.scrollIntoView({ behavior: "smooth", block: "center" });

/* ───────────────────────── Form ───────────────────────── */

type Done = { status: "new" | "waiting" | "invited" | "account"; position: number | null; joinedAt: string | null };
const asDone = (b: { already?: boolean; status?: string; position?: number | null; joinedAt?: string | null }): Done => ({
  status: !b.already ? "new" : b.status === "account" || b.status === "invited" ? b.status : "waiting",
  position: b.position ?? null,
  joinedAt: b.joinedAt ?? null,
});
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : null);

function JoinCard() {
  const [f, setF] = useState({ full_name: "", email: "", phone: "", role: "student", institution: "", level: "", heard_from: "", website: "" });
  const [otherSchool, setOtherSchool] = useState(false);
  const [interests, setInterests] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [copied, setCopied] = useState(false);
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const toggle = (i: string) => setInterests((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));
  const go = (n: number) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    // Step 1 only has the required fields, so the browser has already validated them.
    // Before step 2, check whether this email has already signed up so they don't fill the rest for nothing.
    if (step === 0) {
      setBusy(true);
      const res = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ check: true, email: f.email }) }).catch(() => null);
      const body = res ? await res.json().catch(() => ({})) : {};
      setBusy(false);
      if (res && res.status === 400 && body.error) return setErr(body.error);
      if (body.already) return setDone(asDone(body));
      return go(1); // a failed check never blocks joining
    }
    setBusy(true);
    const res = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, interests, ref_code: currentRefCode() }) });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(body.error || "Something went wrong. Please try again.");
    setDone(asDone(body));
  }

  function resetEmail() {
    setDone(null);
    setErr(null);
    setDir(-1);
    setStep(0);
    setF({ ...f, email: "" });
  }

  const slide = {
    enter: (d: number) => ({ x: d * 40, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d * -40, opacity: 0 }),
  };

  return (
    <motion.div
      id="join"
      initial={{ opacity: 0, y: 40, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.8, delay: 0.25, ease }}
      className="relative scroll-mt-28 rounded-[1.75rem] p-[1.5px] overflow-hidden shadow-2xl shadow-black/40 bg-gradient-to-br from-fuchsia-300/70 via-white/20 to-purple-300/70 lg:bg-none"
    >
      {/* Spinning glow border */}
      <motion.div
        aria-hidden
        className="hidden lg:block absolute -inset-[60%] will-change-transform bg-[conic-gradient(from_0deg,transparent_0deg,#c084fc_60deg,#f0abfc_90deg,transparent_150deg,transparent_360deg)]"
        animate={{ rotate: 360 }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
      />
      <div className="relative rounded-[calc(1.75rem-1.5px)] bg-white dark:bg-zinc-950 p-6 md:p-8 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {done && done.status !== "new" ? (
            <motion.div key="already" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease }} className="text-center py-6" role="status">
              <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 16 }} className="w-20 h-20 mx-auto mb-5 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                {done.status === "account" ? <LogIn className="w-9 h-9" /> : done.status === "invited" ? <MailCheck className="w-9 h-9" /> : <UserCheck className="w-9 h-9" />}
              </motion.div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary mb-2">Already signed up</p>
              <h2 className="font-headline text-2xl md:text-3xl font-bold mb-3 text-on-surface">
                {done.status === "account" ? "You already have an account" : done.status === "invited" ? "You've already been invited" : "You're already on the waitlist"}
              </h2>
              <p className="text-on-surface-variant mb-5 leading-relaxed">
                {done.status === "account" ? (
                  <><b className="text-on-surface">{f.email}</b> is already registered on Legal Mouse. Log in to continue.</>
                ) : done.status === "invited" ? (
                  <>We&apos;ve already sent a personal sign-up link to <b className="text-on-surface">{f.email}</b>. Look for the email &ldquo;Your Legal Mouse access is ready&rdquo; (check spam too).</>
                ) : (
                  <><b className="text-on-surface">{f.email}</b> joined the waitlist{fmtDate(done.joinedAt) ? <> on {fmtDate(done.joinedAt)}</> : null}. There&apos;s nothing more to do: we&apos;ll email you the moment your access is ready.</>
                )}
              </p>
              {done.status === "waiting" && done.position && (
                <div className="inline-block rounded-2xl bg-primary/5 border border-primary/15 px-8 py-4 mb-5">
                  <p className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Your place in line</p>
                  <p className="font-headline text-5xl font-extrabold text-primary tracking-tight">#{done.position.toLocaleString()}</p>
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                {done.status === "account" ? (
                  <>
                    <a href="/login" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/25">
                      <LogIn className="w-4 h-4" /> Log in
                    </a>
                    <a href="/forgot-password" className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-surface-container-high font-bold text-sm text-on-surface">Forgot password?</a>
                  </>
                ) : (
                  <a href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-green-600 text-white font-bold text-sm">
                    <MessageCircle className="w-4 h-4" /> Invite classmates
                  </a>
                )}
              </div>
              <button type="button" onClick={resetEmail} className="mt-5 text-sm font-bold text-primary hover:underline underline-offset-4">
                Use a different email
              </button>
            </motion.div>
          ) : done ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease }} className="relative text-center py-6">
              <Confetti />
              <div className="relative w-20 h-20 mx-auto mb-5">
                <motion.div className="absolute inset-0 rounded-full bg-green-500/15" initial={{ scale: 0 }} animate={{ scale: [0, 1.25, 1] }} transition={{ duration: 0.6, ease }} />
                <svg viewBox="0 0 52 52" className="relative w-20 h-20 text-green-600">
                  <motion.path d="M15 27 l7 7 l15 -16" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.35, duration: 0.5, ease }} />
                </svg>
              </div>
              <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="font-headline text-2xl md:text-3xl font-bold mb-3 text-on-surface">
                You&apos;re on the list!
              </motion.h2>
              {done.position && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="inline-block rounded-2xl bg-primary/5 border border-primary/15 px-8 py-4 mb-4">
                  <p className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Your place in line</p>
                  <p className="font-headline text-5xl font-extrabold text-primary tracking-tight">#<CountUp to={done.position} /></p>
                </motion.div>
              )}
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="text-on-surface-variant mb-7">
                We&apos;ll email <b className="text-on-surface">{f.email}</b> the moment your access is ready. Keep an eye on your inbox (and spam).
              </motion.p>
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }}>
                <p className="text-sm font-bold mb-3 text-on-surface">Bring your classmates along</p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  <motion.a whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-green-600 text-white font-bold text-sm shadow-lg shadow-green-600/25">
                    <MessageCircle className="w-4 h-4" /> Share on WhatsApp
                  </motion.a>
                  <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={() => navigator.clipboard.writeText(shareUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })} className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-surface-container-high font-bold text-sm text-on-surface">
                    {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />} {copied ? "Link copied" : "Copy link"}
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          ) : (
            <motion.form key="form" onSubmit={submit} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.3 }}>
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-headline text-2xl font-bold text-on-surface">{step === 0 ? "Join the waitlist" : "Tell us about you"}</h2>
                  <p className="text-sm text-on-surface-variant mt-1">{step === 0 ? "Takes 30 seconds. Free." : "Helps us invite the right people first."}</p>
                </div>
                <span className="text-xs font-bold text-primary bg-primary/10 rounded-full px-3 py-1 whitespace-nowrap">Step {step + 1} of 2</span>
              </div>
              <div className="h-1 rounded-full bg-surface-container-high mb-6 overflow-hidden">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-primary to-fuchsia-500" animate={{ width: step === 0 ? "50%" : "100%" }} transition={{ duration: 0.5, ease }} />
              </div>
              <input type="text" name="website" value={f.website} onChange={up("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

              <AnimatePresence mode="wait" custom={dir} initial={false}>
                {step === 0 ? (
                  <motion.div key="s0" custom={dir} variants={slide} initial="enter" animate="center" exit="exit" transition={{ duration: 0.35, ease }} className="space-y-4">
                    <label className="block">
                      <span className="text-xs font-bold text-on-surface-variant">Full name *</span>
                      <input required minLength={2} value={f.full_name} onChange={up("full_name")} className={`${field} mt-1`} placeholder="e.g. Chiamaka Okafor" autoComplete="name" autoFocus={false} />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-on-surface-variant">Email *</span>
                      <input required type="email" value={f.email} onChange={up("email")} className={`${field} mt-1`} placeholder="you@example.com" autoComplete="email" />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-on-surface-variant">WhatsApp number <span className="font-normal">(optional)</span></span>
                      <input type="tel" value={f.phone} onChange={up("phone")} className={`${field} mt-1`} placeholder="080…" autoComplete="tel" />
                    </label>
                  </motion.div>
                ) : (
                  <motion.div key="s1" custom={dir} variants={slide} initial="enter" animate="center" exit="exit" transition={{ duration: 0.35, ease }} className="space-y-4">
                    <div>
                      <span className="text-xs font-bold text-on-surface-variant">I am a</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1">
                        {ROLES.map((r) => (
                          <button type="button" key={r.id} onClick={() => setF({ ...f, role: r.id })} className={`relative rounded-xl border px-3 py-2.5 text-sm font-bold transition-colors ${f.role === r.id ? "border-primary text-primary" : "border-outline-variant/40 text-on-surface-variant hover:border-primary/40"}`}>
                            {f.role === r.id && <motion.span layoutId="role-pill" className="absolute inset-0 rounded-xl bg-primary/10" transition={{ type: "spring", stiffness: 450, damping: 32 }} />}
                            <span className="relative">{r.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs font-bold text-on-surface-variant">{f.role === "lawyer" ? "Firm / organisation" : "University / Law School"}</span>
                        {f.role === "lawyer" ? (
                          <input value={f.institution} onChange={up("institution")} className={`${field} mt-1`} placeholder="Your firm" />
                        ) : (
                          <>
                            <select
                              value={otherSchool ? "__other" : f.institution}
                              onChange={(e) => {
                                const v = e.target.value;
                                setOtherSchool(v === "__other");
                                setF((cur) => ({ ...cur, institution: v === "__other" ? "" : v }));
                              }}
                              className={`${field} mt-1`}
                            >
                              <option value="">Choose your school</option>
                              {LAW_SCHOOLS.map((s) => <option key={s.name} value={s.name}>{schoolOption(s)}</option>)}
                              <option value="__other">Other (type it)</option>
                            </select>
                            {otherSchool && <input value={f.institution} onChange={up("institution")} maxLength={160} className={`${field} mt-2`} placeholder="Type your school's name" />}
                          </>
                        )}
                      </label>
                      <AnimatePresence mode="popLayout" initial={false}>
                        {f.role === "student" ? (
                          <motion.label key="lvl" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="block">
                            <span className="text-xs font-bold text-on-surface-variant">Level</span>
                            <select value={f.level} onChange={up("level")} className={`${field} mt-1`}>
                              <option value="">Select</option>
                              {LEVELS.map((l) => <option key={l}>{l}</option>)}
                            </select>
                          </motion.label>
                        ) : (
                          <motion.label key="heard" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="block">
                            <span className="text-xs font-bold text-on-surface-variant">How did you hear about us?</span>
                            <select value={f.heard_from} onChange={up("heard_from")} className={`${field} mt-1`}>
                              <option value="">Select</option>
                              {HEARD.map((l) => <option key={l}>{l}</option>)}
                            </select>
                          </motion.label>
                        )}
                      </AnimatePresence>
                    </div>
                    {f.role === "student" && (
                      <label className="block">
                        <span className="text-xs font-bold text-on-surface-variant">How did you hear about us?</span>
                        <select value={f.heard_from} onChange={up("heard_from")} className={`${field} mt-1`}>
                          <option value="">Select</option>
                          {HEARD.map((l) => <option key={l}>{l}</option>)}
                        </select>
                      </label>
                    )}
                    <div>
                      <span className="text-xs font-bold text-on-surface-variant">What are you most excited about?</span>
                      <div className="flex flex-wrap gap-2 mt-1.5">
                        {INTERESTS.map((i) => {
                          const on = interests.includes(i);
                          return (
                            <motion.button layout whileTap={{ scale: 0.92 }} type="button" key={i} onClick={() => toggle(i)} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${on ? "border-primary bg-primary text-white shadow-md shadow-primary/25" : "border-outline-variant/40 text-on-surface-variant hover:border-primary/40"}`}>
                              <AnimatePresence initial={false}>
                                {on && (
                                  <motion.span initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }} className="inline-flex overflow-hidden">
                                    <Check className="w-3 h-3 mr-1 mt-px" />
                                  </motion.span>
                                )}
                              </AnimatePresence>
                              {i}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {err && (
                  <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto", x: [0, -6, 6, -4, 4, 0] }} exit={{ opacity: 0, height: 0 }} className="text-sm text-red-600 mt-4">
                    {err}
                  </motion.p>
                )}
              </AnimatePresence>

              <div className="flex gap-2 mt-6">
                {step === 1 && (
                  <motion.button initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} type="button" onClick={() => go(0)} className="flex items-center justify-center px-4 rounded-xl border border-outline-variant/40 text-on-surface-variant hover:text-on-surface" aria-label="Back">
                    <ArrowLeft className="w-4 h-4" />
                  </motion.button>
                )}
                <motion.button whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.98 }} disabled={busy} className="group relative flex-1 flex items-center justify-center gap-2 overflow-hidden bg-gradient-to-br from-primary to-primary-container text-white font-bold py-3.5 rounded-xl shadow-lg shadow-primary/30 disabled:opacity-60">
                  <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {busy ? (step === 0 ? "Checking…" : "Joining…") : step === 0 ? "Continue" : "Get early access"}
                  {!busy && <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                </motion.button>
              </div>
              <p className="text-[11px] text-center text-on-surface-variant mt-3">{step === 0 ? "No spam, ever. Your details stay private." : "By joining you agree to hear from us about your access."}</p>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

/* ───────────────────────── Hero ───────────────────────── */

const FLOATERS = [
  { Icon: Scale, cls: "top-[14%] left-[6%] w-10 h-10", d: 0 },
  { Icon: Gavel, cls: "top-[68%] left-[3%] w-8 h-8", d: 1.2 },
  { Icon: BookOpenCheck, cls: "top-[8%] right-[44%] w-7 h-7", d: 0.6 },
  { Icon: Landmark, cls: "bottom-[8%] right-[46%] w-9 h-9", d: 1.8 },
  { Icon: GraduationCap, cls: "top-[40%] right-[3%] w-8 h-8", d: 2.4 },
];

function Hero({ count }: { count: number | null }) {

  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#1f0738] via-[#4b1080] to-[#7f22ce]" />
      {/* Colour glows (static: moving large blurred layers made scrolling stutter) */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute -top-40 -right-40 w-[38rem] h-[38rem] rounded-full bg-fuchsia-400/25 blur-3xl" />
        <div className="absolute -bottom-48 -left-32 w-[32rem] h-[32rem] rounded-full bg-indigo-400/25 blur-3xl" />
        <div className="absolute top-1/3 left-1/3 w-[22rem] h-[22rem] rounded-full bg-purple-300/15 blur-3xl" />
      </div>
      {/* Fine grid */}
      <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" aria-hidden />
      {/* Floating legal icons */}
      {FLOATERS.map(({ Icon, cls, d }, i) => (
        <motion.div key={i} className={`absolute hidden xl:block text-white/15 pointer-events-none ${cls}`} initial={{ opacity: 0 }} animate={{ opacity: 1, y: [0, -14, 0] }} transition={{ opacity: { delay: 0.6 + d * 0.2, duration: 1 }, y: { duration: 7 + i, repeat: Infinity, ease: "easeInOut", delay: d } }} aria-hidden>
          <Icon className="w-full h-full" strokeWidth={1.4} />
        </motion.div>
      ))}

      <div className="relative max-w-7xl mx-auto px-6 md:px-8 pt-14 pb-20 md:pt-20 md:pb-28 grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center">
        <div className="text-white">
          <motion.span initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 backdrop-blur px-4 py-1.5 text-xs font-bold tracking-wide">
            <span className="relative flex w-2 h-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
              <span className="relative inline-flex w-2 h-2 rounded-full bg-green-400" />
            </span>
            Early access · Limited spots
          </motion.span>

          <h1 className="font-headline text-[2.15rem] sm:text-5xl leading-[1.08] md:text-6xl font-extrabold tracking-tight mt-6 mb-6">
            {["Study", "law", "the", "way"].map((w, i) => (
              <motion.span key={w} className="inline-block mr-[0.25em]" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.07, duration: 0.6, ease }}>
                {w}
              </motion.span>
            ))}
            <motion.span className="block" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.6, ease }}>
              it&apos;s actually
              <span className="block">
                <WordRotator words={["practised.", "argued.", "defended.", "written."]} className="pb-[0.14em] bg-gradient-to-r from-fuchsia-200 via-white to-purple-200 bg-clip-text text-transparent" />
              </span>
            </motion.span>
          </h1>

          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65, duration: 0.6 }} className="text-lg md:text-xl text-white/85 leading-relaxed max-w-xl mb-8">
            Legal Mouse brings everything a Nigerian law student needs into one place: AI supervision for your final-year project, live mock trials, a moot court coach, notes, authorities and a community of fellow students.
          </motion.p>

          <ul className="space-y-3 mb-9">
            {["Built for Nigerian law and the NALT citation guide", "From 100 Level to Law School, plus tools for lecturers", "Waitlist members get in first, with founding-member benefits"].map((t, i) => (
              <motion.li key={t} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 + i * 0.1, duration: 0.5, ease }} className="flex gap-3 text-white/90">
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.95 + i * 0.1, type: "spring", stiffness: 500, damping: 18 }} className="mt-0.5 w-5 h-5 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </motion.span>
                {t}
              </motion.li>
            ))}
          </ul>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="flex flex-wrap items-center gap-4">
            <div className="flex -space-x-2.5">
              {["CO", "AB", "TF", "EN", "KM"].map((n, i) => (
                <motion.span key={n} initial={{ scale: 0, x: -10 }} animate={{ scale: 1, x: 0 }} transition={{ delay: 1.25 + i * 0.07, type: "spring", stiffness: 400, damping: 20 }} className="w-9 h-9 rounded-full border-2 border-[#4b1080] text-[11px] font-bold flex items-center justify-center text-white" style={{ background: ["#a855f7", "#ec4899", "#6366f1", "#14b8a6", "#f59e0b"][i] }}>
                  {n}
                </motion.span>
              ))}
            </div>
            <p className="text-sm text-white/85">
              {count && count >= 25 ? (
                <>
                  <b className="text-white text-base"><CountUp to={count} />+</b> law students already on the list
                </>
              ) : (
                <>Be one of the <b className="text-white">first</b> to get in</>
              )}
            </p>
          </motion.div>

          <motion.button whileTap={{ scale: 0.97 }} onClick={scrollToForm} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} className="lg:hidden mt-8 inline-flex items-center gap-2 bg-white text-[#4b1080] font-bold py-3.5 px-6 rounded-xl shadow-lg">
            Join the waitlist <ArrowRight className="w-4 h-4" />
          </motion.button>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }} className="hidden lg:flex items-center gap-3 mt-8 text-sm text-white/65">
            <ShieldCheck className="w-5 h-5" /> Your details are private and only used to give you access.
          </motion.div>
        </div>

        <JoinCard />
      </div>

      {/* Curved bottom edge */}
      <svg className="absolute bottom-0 left-0 w-full h-10 md:h-16 text-surface" viewBox="0 0 1440 64" preserveAspectRatio="none" aria-hidden>
        <path d="M0 64h1440V20C1200 56 960 64 720 64S240 56 0 20z" fill="currentColor" />
      </svg>
    </section>
  );
}

/* ───────────────────────── Sections ───────────────────────── */

function Timeline() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 55%"] });
  const line = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return (
    <ol ref={ref} className="relative grid md:grid-cols-4 gap-8 md:gap-6">
      {/* Progress line: horizontal on desktop, vertical on mobile */}
      <div className="hidden md:block absolute top-[22px] left-[22px] right-[22px] h-0.5 bg-primary/15 rounded-full" aria-hidden>
        <motion.div className="h-full bg-gradient-to-r from-primary to-fuchsia-500 rounded-full origin-left" style={{ scaleX: line }} />
      </div>
      <div className="md:hidden absolute top-[22px] bottom-[22px] left-[21px] w-0.5 bg-primary/15 rounded-full" aria-hidden>
        <motion.div className="w-full h-full bg-gradient-to-b from-primary to-fuchsia-500 rounded-full origin-top" style={{ scaleY: line }} />
      </div>
      {STEPS.map((s, i) => (
        <motion.li key={s.title} className="relative flex md:block gap-5" initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ delay: i * 0.15, duration: 0.55, ease }}>
          <motion.span initial={{ scale: 0.4 }} whileInView={{ scale: 1 }} viewport={{ once: true, margin: "-80px" }} transition={{ delay: i * 0.15 + 0.1, type: "spring", stiffness: 400, damping: 16 }} className="relative z-10 shrink-0 w-11 h-11 rounded-full bg-primary text-white flex items-center justify-center font-headline font-bold shadow-lg shadow-primary/30 ring-4 ring-surface-container-low md:mb-5">
            {i + 1}
          </motion.span>
          <div>
            <h3 className="font-headline text-lg font-bold mb-1.5 flex items-center gap-2 text-on-surface"><s.icon className="w-4 h-4 text-primary" /> {s.title}</h3>
            <p className="text-on-surface-variant text-[15px] leading-relaxed">{s.text}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="space-y-3">
      {FAQ.map((x, i) => {
        const on = open === i;
        return (
          <Reveal key={x.q} delay={i * 0.06}>
            <motion.div layout className={`rounded-2xl border bg-surface-container-lowest transition-colors ${on ? "border-primary/30 shadow-lg shadow-primary/5" : "border-outline-variant/20 hover:border-primary/20"}`}>
              <button onClick={() => setOpen(on ? null : i)} className="w-full flex items-center justify-between gap-4 p-5 text-left font-bold text-on-surface" aria-expanded={on}>
                {x.q}
                <motion.span animate={{ rotate: on ? 45 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 22 }} className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${on ? "bg-primary text-white" : "bg-primary/10 text-primary"}`}>
                  <Plus className="w-4 h-4" />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease }} className="overflow-hidden">
                    <p className="px-5 pb-5 -mt-1 text-on-surface-variant leading-relaxed">{x.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </Reveal>
        );
      })}
    </div>
  );
}

function SectionHead({ kicker, title, text, center }: { kicker: string; title: string; text?: string; center?: boolean }) {
  return (
    <Reveal className={`max-w-2xl mb-12 ${center ? "mx-auto text-center" : ""}`}>
      <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-primary mb-3">
        <Sparkles className="w-3.5 h-3.5" /> {kicker}
      </p>
      <h2 className="font-headline text-3xl md:text-5xl font-bold tracking-tight mb-4 text-on-surface">{title}</h2>
      {text && <p className="text-on-surface-variant text-lg leading-relaxed">{text}</p>}
    </Reveal>
  );
}

/* ───────────────────────── Page ───────────────────────── */

export default function WaitlistPage() {
  const [count, setCount] = useState<number | null>(null);
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });
  const heroEnd = useRef<HTMLDivElement>(null);
  const [pastHero, setPastHero] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => {
    const next = v > (heroEnd.current?.offsetTop ?? 800) - 200;
    if (next !== pastHero) setPastHero(next);
  });

  useEffect(() => {
    fetch("/api/waitlist")
      .then((r) => r.json())
      .then((d) => setCount(typeof d.count === "number" ? d.count : null))
      .catch(() => {});
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <main className="bg-surface text-on-surface overflow-x-clip">
        <motion.div className="fixed top-0 left-0 right-0 h-1 z-[70] origin-left bg-gradient-to-r from-primary via-fuchsia-500 to-purple-300" style={{ scaleX: progress }} aria-hidden />

        <Hero count={count} />
        <div ref={heroEnd} aria-hidden />

        {/* Subjects ticker */}
        <section className="pt-6 pb-2">
          <Reveal>
            <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-on-surface-variant mb-5">Notes, authorities and practice across your whole degree</p>
          </Reveal>
          <Marquee items={SUBJECTS} />
        </section>

        {/* Peek inside */}
        <section className="max-w-7xl mx-auto px-6 md:px-8 py-20 md:py-28">
          <SectionHead kicker="Take a peek inside" title="See what you're signing up for" text="A quick look at the tools waiting for you. Tap a feature to see it in action." />
          <Reveal y={40}>
            <FeaturePeek />
          </Reveal>
        </section>

        {/* Features grid */}
        <section className="bg-surface-container-low border-y border-outline-variant/15">
          <div className="max-w-7xl mx-auto px-6 md:px-8 py-20 md:py-28">
            <SectionHead kicker="What is Legal Mouse?" title="One platform for your entire law degree" text="Stop juggling WhatsApp PDFs, scattered notes and guesswork. Legal Mouse gives you the tools to learn the law, practise advocacy and write a project you can defend." />
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((x, i) => (
                <Reveal key={x.title} delay={(i % 3) * 0.1}>
                  <SpotlightCard className="group h-full rounded-3xl border border-outline-variant/20 bg-surface-container-lowest p-7 hover:border-primary/40 hover:shadow-2xl hover:shadow-primary/10 transition-[border-color,box-shadow]">
                    <motion.div whileHover={{ rotate: [0, -10, 10, 0], scale: 1.08 }} transition={{ duration: 0.5 }} className="relative w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-5 group-hover:bg-primary group-hover:text-white transition-colors">
                      <x.icon className="w-6 h-6" />
                    </motion.div>
                    <h3 className="relative font-headline text-xl font-bold mb-2 text-on-surface">{x.title}</h3>
                    <p className="relative text-on-surface-variant leading-relaxed text-[15px]">{x.text}</p>
                  </SpotlightCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* What to expect */}
        <section className="max-w-7xl mx-auto px-6 md:px-8 py-20 md:py-28">
          <SectionHead kicker="What to expect" title="What happens after you join" />
          <Timeline />
        </section>

        {/* FAQ */}
        <section className="bg-surface-container-low border-y border-outline-variant/15">
          <div className="max-w-3xl mx-auto px-6 md:px-8 py-20 md:py-24">
            <SectionHead kicker="FAQ" title="Questions, answered" center />
            <Faq />
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-6 md:px-8 py-20 md:py-28">
          <Reveal y={40} className="relative max-w-5xl mx-auto overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#1f0738] via-[#4b1080] to-[#7f22ce] px-8 py-14 md:p-16 text-center text-white shadow-2xl shadow-primary/30">
            <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-fuchsia-400/30 blur-3xl" aria-hidden />
            <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-indigo-400/30 blur-3xl" aria-hidden />
            <div className="relative">
              <Scale className="w-10 h-10 mx-auto mb-5 text-white/80" strokeWidth={1.5} />
              <h2 className="font-headline text-3xl md:text-5xl font-extrabold tracking-tight mb-4">Your spot is waiting.</h2>
              <p className="text-white/80 text-lg max-w-xl mx-auto mb-8">Join now and be among the first law students inside Legal Mouse.</p>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }} onClick={scrollToForm} className="inline-flex items-center gap-2 bg-white text-[#4b1080] font-bold py-4 px-8 rounded-xl shadow-xl">
                Get early access <ArrowRight className="w-4 h-4" />
              </motion.button>
            </div>
          </Reveal>
        </section>

        {/* Sticky mobile CTA */}
        <AnimatePresence>
          {pastHero && (
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="lg:hidden fixed bottom-4 left-4 right-4 z-50">
              <button onClick={scrollToForm} className="w-full flex items-center justify-center gap-2 bg-gradient-to-br from-primary to-primary-container text-white font-bold py-4 rounded-2xl shadow-2xl shadow-primary/40">
                Join the waitlist <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
