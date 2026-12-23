"use client";

import ProBadge from "@/components/pro/ProBadge";
import { useProStatus } from "@/lib/proClient";

/** The PRO tag, shown only for Pro members. */
export default function ProTag({ className = "" }: { className?: string }) {
  return useProStatus()?.pro ? <ProBadge className={className} /> : null;
}
