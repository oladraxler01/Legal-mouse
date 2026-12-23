"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, Loader2, XCircle } from "lucide-react";
import ProBadge from "@/components/pro/ProBadge";
import { formatDate, refreshPro } from "@/lib/proClient";

function Callback() {
  const params = useSearchParams();
  const reference = params.get("reference") || params.get("trxref");
  const [state, setState] = useState<{ phase: "checking" | "ok" | "error"; text?: string; expires?: string }>(
    reference ? { phase: "checking" } : { phase: "error", text: "No payment reference was returned." }
  );
  const started = useRef(false);

  useEffect(() => {
    if (!reference || started.current) return;
    started.current = true;
    (async () => {
      const res = await fetch("/api/pro/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setState({ phase: "error", text: body.error || "We couldn't confirm the payment." });
      setState({ phase: "ok", expires: body.expires });
      void refreshPro();
    })();
  }, [reference]);

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center">
        {state.phase === "checking" && (
          <>
            <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-4" />
            <p className="font-bold text-lg">Confirming your payment…</p>
          </>
        )}
        {state.phase === "ok" && (
          <>
            <div className="w-16 h-16 rounded-2xl bg-green-600/10 text-green-600 flex items-center justify-center mx-auto mb-4">
              <BadgeCheck className="w-9 h-9" />
            </div>
            <h1 className="font-headline font-extrabold text-2xl text-on-surface">You&apos;re on Pro</h1>
            <p className="text-sm text-on-surface-variant mt-1">Payment confirmed by Paystack. Every limit is off.</p>
            <ProBadge className="mt-3" />
            {state.expires && (
              <p className="text-sm text-on-surface-variant mt-2">
                Pro until <b className="text-on-surface">{formatDate(state.expires)}</b>
              </p>
            )}
            <Link href="/dashboard" className="mt-6 flex items-center justify-center h-12 rounded-2xl bg-primary text-on-primary font-bold">
              Back to studying
            </Link>
            <p className="text-xs text-on-surface-variant mt-3">A week before it ends, you&apos;ll see a reminder to renew.</p>
          </>
        )}
        {state.phase === "error" && (
          <>
            <XCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
            <p className="font-bold text-lg mb-1">Payment not confirmed</p>
            <p className="text-on-surface-variant mb-4 text-sm">
              {state.text} If you were charged, it will switch on by itself within a few minutes. If not, contact the Legal Mouse team with reference {reference || "(none)"}.
            </p>
            <Link href="/pro" className="text-primary font-bold">Back to Pro</Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function ProCallbackPage() {
  return (
    <Suspense fallback={null}>
      <Callback />
    </Suspense>
  );
}
