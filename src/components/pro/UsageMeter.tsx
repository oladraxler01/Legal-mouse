"use client";

import Link from "next/link";
import { useProStatus, type ProFeature } from "@/lib/proClient";

const NOUN: Record<ProFeature, [string, string]> = {
  assistant: ["free question", "free questions"],
  documents: ["free document", "free documents"],
  coach: ["free Coach session", "free Coach sessions"],
  voice: ["free call minute", "free call minutes"],
  downloads: ["free download", "free downloads"],
  reads: ["document", "documents"],
};

/** "3 free questions left today · Go Pro". Shows only for free users when 5 or fewer are left. */
export default function UsageMeter({ feature, className = "" }: { feature: ProFeature; className?: string }) {
  const s = useProStatus();
  const u = s?.usage?.[feature];
  if (!s || s.pro || !u || u.limit == null) return null;
  const scale = feature === "voice" ? 60 : 1;
  const left = Math.max(0, Math.floor((u.limit - u.used) / scale));
  if (left > 5) return null;
  return (
    <p className={`text-[11px] text-on-surface-variant text-center ${className}`}>
      <b className="text-primary">{left}</b> {NOUN[feature][left === 1 ? 0 : 1]} left {u.period === "week" ? "this week" : "today"} ·{" "}
      <Link href="/pro" className="font-bold text-primary">Go Pro</Link>
    </p>
  );
}
