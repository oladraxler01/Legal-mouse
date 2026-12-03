"use client";

import { useState } from "react";
import { Check, CreditCard, Loader2, Lock } from "lucide-react";
import type { SvPlanKind } from "@/lib/svBilling";
import { fmtDate, type SvAccessState } from "@/lib/useSvAccess";

/** Plan card with a Paystack checkout button. Shown wherever paid access is needed. */
export default function Paywall({ kind, access, intro }: { kind: SvPlanKind; access: SvAccessState; intro?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const plan = access.plans?.[kind];
  const lapsed = access.expired[kind];

  async function pay() {
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/supervisor/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.url) {
      setBusy(false);
      return setErr(body.error || "Couldn't start the payment.");
    }
    window.location.href = body.url;
  }

  if (access.loading) return <p className="text-on-surface-variant flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Checking your access…</p>;
  if (!plan) return <p className="text-sm text-red-600">{access.error || "Plans couldn't be loaded."}</p>;

  return (
    <div className="max-w-xl rounded-2xl border border-primary/30 bg-surface-container-low p-6 md:p-8">
      <div className="flex items-center gap-3 mb-3">
        <span className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Lock className="w-5 h-5" /></span>
        <div>
          <p className="font-headline text-xl font-bold">{plan.name}</p>
          {lapsed && <p className="text-xs text-amber-700">Your access ended on {fmtDate(lapsed)}. Renew to continue.</p>}
        </div>
      </div>
      {intro && <p className="text-sm text-on-surface-variant mb-4">{intro}</p>}
      <p className="mb-4">
        <span className="font-headline text-4xl font-bold">₦{plan.priceNgn.toLocaleString()}</span>
        <span className="text-on-surface-variant"> for {plan.months} months</span>
      </p>
      <ul className="space-y-2 mb-6">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2 text-sm"><Check className="w-4 h-4 text-primary shrink-0 mt-0.5" /> {f}</li>
        ))}
      </ul>
      {access.online ? (
        <button onClick={pay} disabled={busy} className="w-full flex items-center justify-center gap-2 bg-primary text-on-primary px-6 py-3.5 rounded-xl font-bold disabled:opacity-50">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />} {lapsed ? "Renew" : "Pay"} with Paystack
        </button>
      ) : (
        <p className="text-sm rounded-xl bg-amber-500/10 text-amber-700 p-3">Online payment is opening soon. To activate your access now, contact the Legal Mouse team.</p>
      )}
      {err && <p className="text-sm text-red-600 mt-3">{err}</p>}
      <p className="text-xs text-on-surface-variant mt-3">Card, bank transfer and USSD through Paystack. Your access starts as soon as the payment is confirmed.</p>
    </div>
  );
}
