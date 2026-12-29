"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2, Mail, Megaphone, ShieldCheck, Trophy } from "lucide-react";
import { LAW_SCHOOLS, schoolOption, RACE_ENDS_LABEL, RACE_LEVELS, RACE_PRIZES, naira, raceEnded } from "@/lib/race";

const OTHER = "__other";
const field = "w-full h-12 rounded-xl border-[1.5px] border-[#e3dcea] focus:border-[#6e00c1] bg-white px-3.5 text-[15px] outline-none transition";
const label = "block text-[13px] font-bold text-[#3b3546] mb-1.5";

export default function ApplyForm() {
  const [f, setF] = useState({ name: "", email: "", confirmEmail: "", whatsapp: "", school: "", other: "", level: "" });
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | "pending" | "approved">(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const mismatch = f.confirmEmail.length > 3 && f.confirmEmail.trim().toLowerCase() !== f.email.trim().toLowerCase();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const school = f.school === OTHER ? f.other.trim() : f.school;
    const check =
      f.name.trim().split(/\s+/).length < 2 ? "Enter your full name (first and last name)."
      : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim()) ? "Enter a valid email address."
      : f.confirmEmail.trim().toLowerCase() !== f.email.trim().toLowerCase() ? "The two email addresses don't match."
      : f.whatsapp.replace(/\D/g, "").length < 10 ? "Enter a valid WhatsApp number."
      : school.length < 3 ? "Choose your school."
      : !f.level ? "Choose your level."
      : !agree ? "Please tick the box to agree to the rules."
      : null;
    if (check) return setErr(check);
    setBusy(true);
    try {
      const r = await fetch("/api/race/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, school, agree }),
      });
      const j = (await r.json().catch(() => ({}))) as { error?: string; status?: "pending" | "approved" };
      if (!r.ok || j.error) setErr(j.error || "Something went wrong. Please try again.");
      else {
        setDone(j.status || "pending");
        window.scrollTo({ top: 0 });
      }
    } catch {
      setErr("No internet connection. Please try again.");
    }
    setBusy(false);
  }

  const shell = (children: React.ReactNode) => (
    <main className="bg-[#f9f9f9] text-[#1b1b1b] min-h-screen pt-24 md:pt-32 pb-16 px-5">
      <div className="max-w-xl mx-auto">{children}</div>
    </main>
  );

  if (done)
    return shell(
      <div className="bg-white border border-[#eee] rounded-3xl p-7 md:p-10 text-center">
        <span className="w-16 h-16 rounded-full bg-green-600 text-white flex items-center justify-center mx-auto"><Check className="w-8 h-8" strokeWidth={3} /></span>
        <h1 className="font-headline text-2xl md:text-3xl font-extrabold mt-5">{done === "approved" ? "You're already an ambassador" : "Application received"}</h1>
        <p className="text-[15px] text-[#5b5466] mt-3 leading-relaxed">
          {done === "approved" ? (
            <>This email is already approved. Check your inbox for your code, or sign in to see your rank.</>
          ) : (
            <>Thank you, {f.name.trim().split(/\s+/)[0]}. We&apos;ll review your application and you&apos;ll be contacted shortly after it has been approved.</>
          )}
        </p>
        {done === "pending" && (
          <div className="mt-6 text-left bg-[#f6efff] border border-[#e6d4fb] rounded-2xl p-4 space-y-3 text-sm text-[#3b3546]">
            <p className="flex gap-3"><Mail className="w-5 h-5 text-[#6e00c1] shrink-0" /> <span>Watch <b>{f.email.trim()}</b>. Your code and a link to set up your account will come there. Check your spam folder too.</span></p>
            <p className="flex gap-3"><ShieldCheck className="w-5 h-5 text-[#6e00c1] shrink-0" /> <span>We may also message you on WhatsApp at <b>{f.whatsapp.trim()}</b>.</span></p>
          </div>
        )}
        <Link href={done === "approved" ? "/race" : "/ambassadors"} style={{ color: "#fff" }} className="mt-7 h-12 rounded-2xl bg-[#6e00c1] font-extrabold flex items-center justify-center">
          {done === "approved" ? "Sign in" : "Back to the Campus Race"}
        </Link>
      </div>
    );

  if (raceEnded())
    return shell(<p className="text-center font-semibold">The Campus Race has ended. Thank you for your interest.</p>);

  return shell(
    <>
      <Link href="/ambassadors" className="inline-flex items-center gap-2 font-bold text-sm mb-5"><ArrowLeft className="w-5 h-5" /> Campus Race</Link>
      <h1 className="font-headline text-[28px] md:text-4xl font-extrabold leading-tight">Become your campus ambassador</h1>
      <p className="text-[15px] text-[#5b5466] mt-2 leading-relaxed">
        No account needed. Fill this in and we&apos;ll get back to you. The top 3 ambassadors on {RACE_ENDS_LABEL} win {RACE_PRIZES.map(naira).join(", ")}.
      </p>
      <div className="flex gap-2 mt-4 text-xs font-bold text-[#6e00c1]">
        <span className="inline-flex items-center gap-1.5 bg-[#f3e8fc] rounded-full px-3 py-1.5"><Trophy className="w-3.5 h-3.5" /> Cash prizes</span>
        <span className="inline-flex items-center gap-1.5 bg-[#f3e8fc] rounded-full px-3 py-1.5"><Megaphone className="w-3.5 h-3.5" /> Your own flyer</span>
      </div>

      <form onSubmit={submit} noValidate className="bg-white border border-[#eee] rounded-3xl p-5 md:p-7 mt-6 space-y-5">
        <div>
          <label className={label} htmlFor="ap-name">Full name</label>
          <input id="ap-name" value={f.name} onChange={set("name")} autoComplete="name" maxLength={120} placeholder="e.g. Chidi Eze" className={field} />
        </div>
        <div>
          <label className={label} htmlFor="ap-email">Email</label>
          <input id="ap-email" type="email" value={f.email} onChange={set("email")} autoComplete="email" maxLength={200} placeholder="you@example.com" className={field} />
        </div>
        <div>
          <label className={label} htmlFor="ap-email2">Confirm email</label>
          <input
            id="ap-email2"
            type="email"
            value={f.confirmEmail}
            onChange={set("confirmEmail")}
            onPaste={(e) => e.preventDefault()}
            autoComplete="off"
            maxLength={200}
            placeholder="Type your email again"
            className={`${field} ${mismatch ? "!border-red-500" : ""}`}
          />
          {mismatch && <p className="text-xs font-semibold text-red-600 mt-1.5">The emails don&apos;t match yet.</p>}
          <p className="text-xs text-[#5b5466] mt-1.5">Your code and account link will be sent here, so make sure it&apos;s correct.</p>
        </div>
        <div>
          <label className={label} htmlFor="ap-wa">WhatsApp number <span className="font-medium text-[#5b5466]">(so we can reach you and pay you)</span></label>
          <input id="ap-wa" value={f.whatsapp} onChange={set("whatsapp")} inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0803 123 4567" className={field} />
        </div>
        <div>
          <label className={label} htmlFor="ap-school">Your school</label>
          <select id="ap-school" value={f.school} onChange={set("school")} className={`${field} ${f.school ? "" : "text-[#8a8494]"}`}>
            <option value="">Choose your school</option>
            {LAW_SCHOOLS.map((s) => <option key={s.name} value={s.name}>{schoolOption(s)}</option>)}
            <option value={OTHER}>Other (type it)</option>
          </select>
          {f.school === OTHER && <input value={f.other} onChange={set("other")} maxLength={120} placeholder="Type your school's name" className={`${field} mt-2`} />}
        </div>
        <div>
          <span className={label}>Your level</span>
          <div className="flex flex-wrap gap-2">
            {RACE_LEVELS.map((l) => (
              <button key={l} type="button" onClick={() => setF({ ...f, level: l })} aria-pressed={f.level === l} className={`px-4 h-10 rounded-xl text-sm font-bold cursor-pointer transition ${f.level === l ? "bg-[#6e00c1] text-white" : "bg-[#f1eef4] text-[#5b5466] hover:bg-[#e9e4ee]"}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <label className="flex gap-3 items-start text-sm text-[#3b3546] leading-relaxed cursor-pointer">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="w-5 h-5 mt-0.5 accent-[#6e00c1] shrink-0" />
          I&apos;ll only invite real law students. Fake sign-ups are removed and can cost me my place.
        </label>
        {err && <p className="text-sm font-semibold text-red-600" role="alert">{err}</p>}
        <button type="submit" disabled={busy} className="w-full h-13 py-3.5 rounded-2xl bg-[#6e00c1] text-white font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
          {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Megaphone className="w-5 h-5" />} Send application
        </button>
      </form>
      <p className="text-center text-xs text-[#5b5466] mt-4">
        Already have a Legal Mouse account? You can also <Link href="/race" style={{ color: "#6e00c1" }} className="font-bold">apply in the app</Link>.
      </p>
    </>
  );
}
