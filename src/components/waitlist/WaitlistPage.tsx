"use client";

import { useState } from "react";
import {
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
  MessageCircle,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  UsersRound,
} from "lucide-react";

const FEATURES = [
  { icon: GraduationCap, title: "Project Supervisor", text: "AI supervision for your final-year project: chapter-by-chapter reviews, NALT citation checks, a mock viva Defence Room and a final audit before you submit. Your lecturer can follow along too." },
  { icon: Landmark, title: "Live Mock Trials", text: "Schedule a trial, invite classmates, pick your seat as judge, counsel or witness, and argue live with audio in a virtual courtroom." },
  { icon: Gavel, title: "Moot Court Coach", text: "Practise oral advocacy against an AI judge who interrupts, questions you and scores your submissions, like the real thing." },
  { icon: Bot, title: "AI Legal Assistant", text: "Ask questions on Nigerian law and get clear explanations, grounded in statutes and cases rather than guesswork." },
  { icon: BookOpenCheck, title: "Notes, Authorities & Templates", text: "Summary notes by course, a library of cases and statutes, Black's Law Dictionary and ready-to-use legal templates in one place." },
  { icon: UsersRound, title: "Study Groups & Community", text: "Private study groups with chat and voice notes, and a community where law students ask and answer questions." },
];

const STEPS = [
  { icon: CheckCircle2, title: "You're on the list", text: "You get your place in line straight away. No payment, no commitment." },
  { icon: BellRing, title: "Early access invites", text: "We open Legal Mouse in waves. Waitlist members are invited first, by email (and WhatsApp if you share your number)." },
  { icon: Star, title: "Founding-member benefits", text: "Early access to new features, priority support, and a direct say in what we build next for law students." },
  { icon: Rocket, title: "Public launch", text: "By launch day you'll already know your way around, ahead of your classmates." },
];

const FAQ = [
  { q: "Who is Legal Mouse for?", a: "Nigerian law students from 100 Level to Law School, and the lecturers who supervise them. Legal practitioners who want a sharper research and drafting tool are welcome too." },
  { q: "Does it cost anything to join the waitlist?", a: "No. Joining is free. Most of Legal Mouse is free to use; a few advanced tools, like Project Supervisor, are paid, and waitlist members hear about founding-member offers first." },
  { q: "When will I get access?", a: "Invites go out in waves, starting with the earliest sign-ups. You'll get an email the moment your access is ready." },
  { q: "Is it built for Nigerian law?", a: "Yes. Notes, authorities and templates follow Nigerian law, and project feedback follows the NALT citation guide used by Nigerian law faculties." },
  { q: "Will you spam me?", a: "No. We only write about your access and important updates, and you can ask to be removed at any time." },
];

const INTERESTS = ["Project Supervisor", "Mock Trials", "Moot Court Coach", "AI Legal Assistant", "Notes & Authorities", "Study Groups"];
const ROLES = [
  { id: "student", label: "Law student" },
  { id: "lecturer", label: "Lecturer" },
  { id: "lawyer", label: "Lawyer" },
  { id: "other", label: "Other" },
];
const LEVELS = ["100 Level", "200 Level", "300 Level", "400 Level", "500 Level (final year)", "Law School", "Graduate"];
const HEARD = ["WhatsApp", "Instagram", "X (Twitter)", "TikTok", "A friend or classmate", "My lecturer", "Google", "Other"];

const field = "w-full rounded-xl border border-outline-variant/40 bg-white dark:bg-zinc-900 px-4 py-3 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition";

export default function WaitlistPage() {
  const [f, setF] = useState({ full_name: "", email: "", phone: "", role: "student", institution: "", level: "", heard_from: "", website: "" });
  const [interests, setInterests] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ position: number | null; already: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const toggle = (i: string) => setInterests((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    const res = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, interests }) });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(body.error || "Something went wrong. Please try again.");
    setDone({ position: body.position ?? null, already: !!body.already });
  }

  const shareText = "I just joined the Legal Mouse waitlist: the all-in-one platform for Nigerian law students (AI project supervision, live mock trials, moot court coaching). Join here:";
  const shareUrl = "https://legal-mouse.vercel.app/waitlist";

  return (
    <main className="bg-surface text-on-surface">
      {/* ── Hero + form ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#2a0a4a] via-[#4b1080] to-[#7f22ce]" />
        <div className="absolute -top-40 -right-40 w-[36rem] h-[36rem] rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="absolute -bottom-48 -left-32 w-[30rem] h-[30rem] rounded-full bg-indigo-400/20 blur-3xl" />
        <div className="relative max-w-7xl mx-auto px-6 md:px-8 py-16 md:py-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 items-start">
          <div className="text-white pt-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-4 py-1.5 text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" /> Early access · Limited spots
            </span>
            <h1 className="font-headline text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.05] mt-6 mb-5">
              Study law the way it&apos;s actually practised.
            </h1>
            <p className="text-lg md:text-xl text-white/85 leading-relaxed max-w-xl mb-8">
              Legal Mouse brings everything a Nigerian law student needs into one place: AI supervision for your final-year project, live mock trials, a moot court coach, notes, authorities and a community of fellow students.
            </p>
            <ul className="space-y-3 mb-10">
              {["Built for Nigerian law and the NALT citation guide", "From 100 Level to Law School, plus tools for lecturers", "Waitlist members get in first, with founding-member benefits"].map((t) => (
                <li key={t} className="flex gap-3 text-white/90">
                  <span className="mt-0.5 w-5 h-5 rounded-full bg-white/15 flex items-center justify-center shrink-0"><Check className="w-3.5 h-3.5" /></span>
                  {t}
                </li>
              ))}
            </ul>
            <a href="#join" className="lg:hidden inline-flex items-center gap-2 bg-white text-[#4b1080] font-bold py-3.5 px-6 rounded-xl shadow-lg mb-2">
              Join the waitlist <ArrowRight className="w-4 h-4" />
            </a>
            <div className="hidden lg:flex items-center gap-4 text-sm text-white/70">
              <ShieldCheck className="w-5 h-5" /> Your details are private and only used to give you access.
            </div>
          </div>

          {/* Form card */}
          <div id="join" className="scroll-mt-24 rounded-3xl bg-white dark:bg-zinc-950 shadow-2xl shadow-black/30 p-6 md:p-8 border border-white/10">
            {done ? (
              <div className="text-center py-6">
                <div className="w-16 h-16 rounded-full bg-green-500/10 text-green-600 flex items-center justify-center mx-auto mb-5"><CheckCircle2 className="w-9 h-9" /></div>
                <h2 className="font-headline text-2xl md:text-3xl font-bold mb-2">{done.already ? "You're already on the list" : "You're on the list!"}</h2>
                {done.position && (
                  <p className="text-on-surface-variant mb-1">
                    You&apos;re number <b className="text-primary text-xl">#{done.position.toLocaleString()}</b> in line.
                  </p>
                )}
                <p className="text-on-surface-variant mb-7">We&apos;ll email <b>{f.email}</b> as soon as your access is ready.</p>
                <p className="text-sm font-bold mb-3">Bring your classmates along</p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  <a href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-green-600 text-white font-bold text-sm">
                    <MessageCircle className="w-4 h-4" /> Share on WhatsApp
                  </a>
                  <button onClick={() => navigator.clipboard.writeText(shareUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })} className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-surface-container-high font-bold text-sm">
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Link copied" : "Copy link"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div>
                  <h2 className="font-headline text-2xl font-bold">Join the waitlist</h2>
                  <p className="text-sm text-on-surface-variant mt-1">Takes 30 seconds. Free.</p>
                </div>
                <input type="text" name="website" value={f.website} onChange={up("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-bold text-on-surface-variant">Full name *</span>
                    <input required value={f.full_name} onChange={up("full_name")} className={`${field} mt-1`} placeholder="e.g. Chiamaka Okafor" autoComplete="name" />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-on-surface-variant">Email *</span>
                    <input required type="email" value={f.email} onChange={up("email")} className={`${field} mt-1`} placeholder="you@example.com" autoComplete="email" />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-on-surface-variant">WhatsApp number</span>
                    <input type="tel" value={f.phone} onChange={up("phone")} className={`${field} mt-1`} placeholder="Optional" autoComplete="tel" />
                  </label>
                </div>
                <div>
                  <span className="text-xs font-bold text-on-surface-variant">I am a</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1">
                    {ROLES.map((r) => (
                      <button type="button" key={r.id} onClick={() => setF({ ...f, role: r.id })} className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition ${f.role === r.id ? "border-primary bg-primary/10 text-primary" : "border-outline-variant/40 text-on-surface-variant hover:border-primary/40"}`}>
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-bold text-on-surface-variant">{f.role === "lawyer" ? "Firm / organisation" : "University / Law School"}</span>
                    <input value={f.institution} onChange={up("institution")} className={`${field} mt-1`} placeholder={f.role === "lawyer" ? "e.g. Aluko & Oyebode" : "e.g. University of Lagos"} />
                  </label>
                  {f.role === "student" ? (
                    <label className="block">
                      <span className="text-xs font-bold text-on-surface-variant">Level</span>
                      <select value={f.level} onChange={up("level")} className={`${field} mt-1`}>
                        <option value="">Select</option>
                        {LEVELS.map((l) => <option key={l}>{l}</option>)}
                      </select>
                    </label>
                  ) : (
                    <label className="block">
                      <span className="text-xs font-bold text-on-surface-variant">How did you hear about us?</span>
                      <select value={f.heard_from} onChange={up("heard_from")} className={`${field} mt-1`}>
                        <option value="">Select</option>
                        {HEARD.map((l) => <option key={l}>{l}</option>)}
                      </select>
                    </label>
                  )}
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
                    {INTERESTS.map((i) => (
                      <button type="button" key={i} onClick={() => toggle(i)} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${interests.includes(i) ? "border-primary bg-primary text-white" : "border-outline-variant/40 text-on-surface-variant hover:border-primary/40"}`}>
                        {interests.includes(i) && <Check className="inline w-3 h-3 mr-1 -mt-0.5" />}
                        {i}
                      </button>
                    ))}
                  </div>
                </div>
                {err && <p className="text-sm text-red-600">{err}</p>}
                <button disabled={busy} className="w-full flex items-center justify-center gap-2 bg-gradient-to-br from-primary to-primary-container text-white font-bold py-3.5 rounded-xl shadow-lg shadow-primary/25 hover:opacity-95 disabled:opacity-60">
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />} {busy ? "Joining…" : "Get early access"}
                </button>
                <p className="text-[11px] text-center text-on-surface-variant">By joining you agree to hear from us about your access. No spam, ever.</p>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* ── What Legal Mouse is ── */}
      <section className="max-w-7xl mx-auto px-6 md:px-8 py-20 md:py-28">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-3">What is Legal Mouse?</p>
          <h2 className="font-headline text-3xl md:text-5xl font-bold tracking-tight mb-4">One platform for your entire law degree</h2>
          <p className="text-on-surface-variant text-lg leading-relaxed">Stop juggling WhatsApp PDFs, scattered notes and guesswork. Legal Mouse gives you the tools to learn the law, practise advocacy and write a project you can defend.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((x) => (
            <div key={x.title} className="group rounded-3xl border border-outline-variant/20 bg-surface-container-lowest p-7 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5 transition">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-5 group-hover:bg-primary group-hover:text-white transition"><x.icon className="w-6 h-6" /></div>
              <h3 className="font-headline text-xl font-bold mb-2">{x.title}</h3>
              <p className="text-on-surface-variant leading-relaxed text-[15px]">{x.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── What to expect ── */}
      <section className="bg-surface-container-low border-y border-outline-variant/15">
        <div className="max-w-7xl mx-auto px-6 md:px-8 py-20 md:py-24">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-3">What to expect</p>
            <h2 className="font-headline text-3xl md:text-5xl font-bold tracking-tight">What happens after you join</h2>
          </div>
          <ol className="grid md:grid-cols-4 gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-11 h-11 rounded-full bg-primary text-white flex items-center justify-center font-headline font-bold">{i + 1}</span>
                  {i < STEPS.length - 1 && <span className="hidden md:block flex-1 h-px bg-primary/25" />}
                </div>
                <h3 className="font-headline text-lg font-bold mb-1.5 flex items-center gap-2"><s.icon className="w-4 h-4 text-primary" /> {s.title}</h3>
                <p className="text-on-surface-variant text-[15px] leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="max-w-3xl mx-auto px-6 md:px-8 py-20 md:py-24">
        <h2 className="font-headline text-3xl md:text-4xl font-bold tracking-tight mb-8 text-center">Questions</h2>
        <div className="space-y-3">
          {FAQ.map((x) => (
            <details key={x.q} className="group rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-5 open:border-primary/30">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 font-bold">
                {x.q}
                <span className="text-primary text-xl leading-none group-open:rotate-45 transition">+</span>
              </summary>
              <p className="text-on-surface-variant mt-3 leading-relaxed">{x.a}</p>
            </details>
          ))}
        </div>
        <div className="text-center mt-12">
          <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="inline-flex items-center gap-2 bg-gradient-to-br from-primary to-primary-container text-white font-bold py-3.5 px-8 rounded-xl shadow-lg shadow-primary/25">
            Join the waitlist <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>
    </main>
  );
}
