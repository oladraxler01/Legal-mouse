"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase";

/** Shown when an ambassador's 24-hour test pass is over. Signs them out. */
export default function AmbassadorEndedPage() {
  const [name, setName] = useState("");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => {
      const full = String(data.session?.user.user_metadata?.full_name || "").trim();
      if (full) setName(full.split(/\s+/)[0]);
      supabase.auth.signOut().catch(() => {});
    });
  }, []);

  return (
    <div className="min-h-[100dvh] bg-surface-container-lowest text-on-surface flex items-center justify-center px-6 text-center">
      <div className="w-full max-w-sm flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-2xl">⏳</div>
        <h1 className="font-headline text-2xl font-extrabold mt-6">Your test pass has ended</h1>
        <p className="text-on-surface-variant mt-3 leading-relaxed">
          Thank you for testing Legal Mouse{name ? `, ${name}` : ""}! Your feedback helps us get it ready for everyone.
        </p>
        <Link href="/register" className="mt-7 w-full block bg-gradient-to-br from-primary to-primary-container text-on-primary font-bold py-3.5 rounded-xl">Create your account</Link>
        <Link href="/login" className="mt-3 text-sm font-semibold text-on-surface-variant">Were you approved? Log in</Link>
      </div>
    </div>
  );
}
