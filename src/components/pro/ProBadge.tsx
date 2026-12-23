import { Crown } from "lucide-react";

export default function ProBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-primary to-[#9b4dff] px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white ${className}`}>
      <Crown className="w-3 h-3" /> PRO
    </span>
  );
}
