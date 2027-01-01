"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BadgeCheck, BookOpen, Check, CreditCard, FileText, Gavel, Loader2, MessageSquare, Phone, Users } from "lucide-react";
import ProBadge from "@/components/pro/ProBadge";
import { formatDate, formatNgn, useProStatus } from "@/lib/proClient";
import PayUnavailable from "@/components/pay/PayUnavailable";

type PlanId = "monthly" | "yearly";

export default function ProPage() {
  const router = useRouter();
  const s = useProStatus();
  const [plan, setPlan] = useState<PlanId>("yearly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  type F = "assistant" | "documents" | "coach" | "voice";
  const show = (f: F, n: number | null | undefined) => {
    if (n === undefined) return "…";
    if (n === null) return "Unlimited";
    return f === "voice" ? `${Math.round(n / 60)} min a day` : `${n} a ${s?.limits[f].period}`;
  };
  const rows: { icon: typeof MessageSquare; label: string; free: string; pro: string }[] = [
    ...([
      ["assistant", MessageSquare, "AI Assistant"],
      ["documents", FileText, "Documents"],
      ["coach", Gavel, "AI Coach"],
      ["voice", Phone, "Voice calls"],
    ] as const).map(([f, icon, label]) => ({ icon, label, free: show(f, s?.limits[f].free), pro: show(f, s ? s.limits[f].pro : undefined) })),
    { icon: BookOpen, label: "Notes, cases, videos", free: "✓", pro: "✓" },
    { icon: Users, label: "Groups, community", free: "✓", pro: "✓" },
  ];

  const monthly = s?.plans.monthly.priceNgn ?? 2000;
  const yearly = s?.plans.yearly.priceNgn ?? 18000;
  const save = Math.round((1 - yearly / (monthly * 12)) * 100);
  const price = plan === "yearly" ? yearly : monthly;

  async function pay() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/pro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "Couldn't start the payment.");
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the payment.");
      setBusy(false);
    }
  }

  const planCard = (id: PlanId, title: string, sub: string, amount: number, tag?: string) => (
    <button
      type="button"
      onClick={() => setPlan(id)}
      aria-pressed={plan === id}
      className={`w-full flex items-center gap-3 rounded-2xl border-[1.5px] px-4 py-3.5 text-left transition-colors cursor-pointer ${
        plan === id ? "border-primary bg-primary/5" : "border-outline-variant/30 bg-surface-container-lowest"
      }`}
    >
      <span className={`w-5 h-5 rounded-full shrink-0 ${plan === id ? "border-[6px] border-primary" : "border-2 border-outline-variant"}`} />
      <span className="flex-1 min-w-0">
        <b className="text-[15px] text-on-surface">{title}</b>
        {tag && <span className="ml-2 align-middle rounded-full bg-green-700 px-2 py-0.5 text-[10px] font-extrabold text-white">{tag}</span>}
        <span className="block text-xs text-on-surface-variant">{sub}</span>
      </span>
      <span className="font-extrabold text-base text-on-surface">{formatNgn(amount)}</span>
    </button>
  );

  return (
    <div className="max-w-xl mx-auto px-5 py-6 md:py-10">
      <button onClick={() => router.back()} className="flex items-center gap-2 text-sm font-bold text-on-surface-variant mb-5 cursor-pointer">
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      {s?.pro && (
        <div className="mb-6 rounded-2xl border border-green-600/30 bg-green-600/5 p-4 flex items-center gap-3">
          <BadgeCheck className="w-8 h-8 text-green-600 shrink-0" />
          <div className="flex-1">
            <p className="font-bold text-on-surface flex items-center gap-2">You&apos;re on Pro <ProBadge /></p>
            <p className="text-sm text-on-surface-variant">Pro until <b className="text-on-surface">{formatDate(s.pro.expires_at)}</b>. Paying again adds time on top.</p>
          </div>
        </div>
      )}

      <h1 className="font-headline text-2xl md:text-3xl font-extrabold text-on-surface">Study without limits</h1>
      <p className="text-sm text-on-surface-variant mt-1">Everything is free to try. Pro removes the daily limits on the AI tools.</p>

      <div className="mt-5 rounded-2xl border border-outline-variant/20 bg-surface-container-lowest overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
          <span />
          <span className="w-[4.5rem]">Free</span>
          <span className="w-[4.5rem] text-primary">Pro</span>
        </div>
        {rows.map(({ icon: Icon, label, free: f, pro }) => (
          <div key={label} className="grid grid-cols-[1fr_auto_auto] gap-x-4 items-center px-4 py-3 border-t border-outline-variant/10 text-[13px]">
            <span className="flex items-center gap-2.5 font-semibold text-on-surface min-w-0">
              <Icon className="w-4 h-4 text-primary shrink-0" /> <span className="leading-snug">{label}</span>
            </span>
            <span className="w-[4.5rem] text-on-surface-variant">{f === "✓" ? <Check className="w-4 h-4" /> : f}</span>
            <span className="w-[4.5rem] font-bold text-primary">{pro === "✓" ? <Check className="w-4 h-4" /> : pro}</span>
          </div>
        ))}
      </div>

      <div className="mt-5 space-y-2.5">
        {planCard("yearly", "Yearly", `${formatNgn(Math.round(yearly / 12))} a month, paid once`, yearly, save > 0 ? `SAVE ${save}%` : undefined)}
        {planCard("monthly", "Monthly", "Pay again each month", monthly)}
      </div>

      {error && <p className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {s && !s.online ? (
        <PayUnavailable className="mt-5" />
      ) : (
      <button
        onClick={pay}
        disabled={busy || !s}
        className="mt-5 w-full h-14 rounded-2xl bg-primary text-on-primary font-bold text-[15px] flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
      >
        {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <CreditCard className="w-5 h-5" />}
        {s?.pro ? `Add ${plan === "yearly" ? "a year" : "a month"} · ${formatNgn(price)}` : `Pay ${formatNgn(price)} with Paystack`}
      </button>
      )}
      <p className="mt-2.5 text-center text-xs text-on-surface-variant">Card, bank transfer or USSD · no automatic charges</p>
      <p className="mt-6 text-center text-xs text-on-surface-variant">
        Final-year project? <Link href="/supervisor" className="font-bold text-primary">Project Supervisor</Link> is a separate plan.
      </p>
    </div>
  );
}
