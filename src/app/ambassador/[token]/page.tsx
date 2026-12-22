"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase";

type Info = { state: "loading" | "open" | "closed" | "full" | "invalid"; label?: string | null; ends_at?: string | null };

const whenText = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === today.toDateString()) return `today, ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `tomorrow, ${time}`;
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

const input = "w-full bg-surface-container border border-outline-variant/30 rounded-xl px-4 py-3.5 text-on-surface outline-none focus:border-primary";

/** Public page an ambassador opens from their 24-hour test link. */
export default function AmbassadorPassPage() {
  const { token } = useParams<{ token: string }>();
  const [info, setInfo] = useState<Info>({ state: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/ambassador?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => setInfo(d))
      .catch(() => setInfo({ state: "invalid" }));
  }, [token]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || "").trim();
    const password = String(f.get("password") || "");
    setBusy(true);
    setError(null);
    const res = await fetch("/api/ambassador", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, name: f.get("name"), email, password }),
    }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) {
      if (d?.state === "closed" || d?.state === "full") setInfo((i) => ({ ...i, state: d.state }));
      setError(d?.error || "Something went wrong. Please try again.");
      setBusy(false);
      return;
    }
    const { error: signInErr } = await createClient().auth.signInWithPassword({ email, password });
    if (signInErr) {
      setError("Your account is ready. Please log in.");
      setBusy(false);
      return;
    }
    window.location.href = "/dashboard";
  }

  return (
    <div className="min-h-[100dvh] bg-surface-container-lowest text-on-surface flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192-v2.png" alt="Legal Mouse" className="w-14 h-14 rounded-2xl" />

        {info.state === "loading" && (
          <p className="mt-8 flex items-center gap-2 text-on-surface-variant"><Loader2 className="w-4 h-4 animate-spin" /> Checking your link…</p>
        )}

        {(info.state === "closed" || info.state === "full" || info.state === "invalid") && (
          <div className="mt-6">
            <h1 className="font-headline text-2xl font-extrabold leading-tight">
              {info.state === "full" ? "This link is full" : info.state === "closed" ? "This ambassador link has closed" : "This link isn't valid"}
            </h1>
            <p className="text-on-surface-variant mt-3 leading-relaxed">
              {info.state === "full"
                ? "Everyone this link was made for has already signed up."
                : "Ambassador test links only work for a short time."}{" "}
              Join the waitlist and we&apos;ll email you when Legal Mouse opens.
            </p>
            <Link href="/waitlist" className="mt-6 block text-center bg-gradient-to-br from-primary to-primary-container text-on-primary font-bold py-3.5 rounded-xl">Join the waitlist</Link>
            <Link href="/login" className="mt-3 block text-center text-sm font-semibold text-on-surface-variant">Already approved? Log in</Link>
          </div>
        )}

        {info.state === "open" && (
          <>
            <h1 className="font-headline text-[26px] font-extrabold leading-tight mt-6">You&apos;re testing Legal Mouse 🎉</h1>
            <div className="mt-4 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm leading-relaxed">
              Ambassador pass{info.label ? <> · <b>{info.label}</b></> : null}
              {info.ends_at && <><br />Your access lasts until <b>{whenText(info.ends_at)}</b>.</>}
            </div>
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block">
                <span className="block text-xs font-bold text-on-surface-variant mb-1.5">Full name</span>
                <input name="name" required maxLength={120} autoComplete="name" className={input} />
              </label>
              <label className="block">
                <span className="block text-xs font-bold text-on-surface-variant mb-1.5">Email</span>
                <input name="email" type="email" required autoComplete="email" placeholder="you@email.com" className={input} />
              </label>
              <label className="block">
                <span className="block text-xs font-bold text-on-surface-variant mb-1.5">Password</span>
                <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" className={input} />
              </label>
              {error && <p className="text-sm text-red-600 dark:text-red-400">{error}{/log in/i.test(error) && <> <Link href="/login" className="underline font-semibold">Log in</Link></>}</p>}
              <button disabled={busy} className="w-full flex items-center justify-center gap-2 bg-gradient-to-br from-primary to-primary-container text-on-primary font-bold py-3.5 rounded-xl cursor-pointer disabled:opacity-60">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Start testing
              </button>
              <p className="text-center text-xs text-on-surface-variant">No waitlist or email check needed.</p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
