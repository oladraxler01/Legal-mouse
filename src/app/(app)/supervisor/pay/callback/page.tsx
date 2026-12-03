"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

function Callback() {
  const params = useSearchParams();
  const router = useRouter();
  const reference = params.get("reference") || params.get("trxref");
  const [state, setState] = useState<{ phase: "checking" | "ok" | "error"; text?: string; kind?: string }>(
    reference ? { phase: "checking" } : { phase: "error", text: "No payment reference was returned." }
  );
  const started = useRef(false);

  useEffect(() => {
    if (!reference || started.current) return;
    started.current = true;
    (async () => {
      const res = await fetch("/api/supervisor/pay/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setState({ phase: "error", text: body.error || "We couldn't confirm the payment." });
      setState({ phase: "ok", kind: body.kind });
      setTimeout(() => router.replace(body.kind === "supervisor" ? "/supervisor/lecturer" : "/supervisor/new"), 1800);
    })();
  }, [reference, router]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-md text-center">
        {state.phase === "checking" && (
          <>
            <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-4" />
            <p className="font-bold text-lg">Confirming your payment…</p>
          </>
        )}
        {state.phase === "ok" && (
          <>
            <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <p className="font-bold text-lg mb-1">Payment confirmed</p>
            <p className="text-on-surface-variant">Your Project Supervisor access is active. Taking you there now.</p>
          </>
        )}
        {state.phase === "error" && (
          <>
            <XCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
            <p className="font-bold text-lg mb-1">Payment not confirmed</p>
            <p className="text-on-surface-variant mb-4">{state.text} If you were charged, contact the Legal Mouse team with reference {reference || "(none)"}.</p>
            <Link href="/supervisor" className="text-primary font-bold">Back to Project Supervisor</Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function PayCallbackPage() {
  return (
    <Suspense fallback={null}>
      <Callback />
    </Suspense>
  );
}
