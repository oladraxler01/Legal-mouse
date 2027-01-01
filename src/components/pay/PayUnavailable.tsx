import { Clock } from "lucide-react";
import { PAY_UNAVAILABLE_TITLE } from "@/lib/payNotice";

/** Replaces a Pay button while online payment is off. */
export default function PayUnavailable({ className = "" }: { className?: string }) {
  return (
    <div className={`flex gap-3 items-start text-left rounded-2xl bg-amber-500/10 border border-amber-500/25 px-4 py-3.5 ${className}`}>
      <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
      <div>
        <p className="font-bold text-sm text-on-surface">{PAY_UNAVAILABLE_TITLE}</p>
        <p className="text-sm text-on-surface-variant mt-0.5">Please check back in 1–2 days. Everything free keeps working in the meantime.</p>
      </div>
    </div>
  );
}
