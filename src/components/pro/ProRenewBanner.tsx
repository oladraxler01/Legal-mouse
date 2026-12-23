"use client";

import Link from "next/link";
import { Crown } from "lucide-react";
import { formatDate, useProStatus } from "@/lib/proClient";

/** Shows on the dashboard in the last 7 days of Pro. */
export default function ProRenewBanner() {
  const pro = useProStatus()?.pro;
  if (!pro) return null;
  // eslint-disable-next-line react-hooks/purity -- a date check on render is fine here
  const days = Math.ceil((new Date(pro.expires_at).getTime() - Date.now()) / 86_400_000);
  if (days > 7) return null;
  return (
    <Link href="/pro" className="mb-8 flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 max-w-2xl">
      <Crown className="w-5 h-5 text-amber-600 shrink-0" />
      <span className="flex-1 text-sm text-on-surface">
        <b>Your Pro ends {days <= 1 ? "tomorrow" : `in ${days} days`}</b>
        <span className="text-on-surface-variant"> ({formatDate(pro.expires_at)}). Renew to keep studying without limits.</span>
      </span>
      <span className="text-sm font-bold text-primary shrink-0">Renew</span>
    </Link>
  );
}
