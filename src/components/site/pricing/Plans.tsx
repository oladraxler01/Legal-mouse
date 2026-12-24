"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Check, Crown, GraduationCap } from "lucide-react";

type Props = {
  monthly: number;
  yearly: number;
  supervisor: number;
  supervisorMonths: number;
  free: { assistant: number; documents: number; coach: number; voiceMin: number };
  proVoiceMin: number;
  signupHref: string;
  ctaLabel: string;
  proHref: string;
  svHref: string;
};

const ngn = (n: number) => n.toLocaleString("en-NG");

function useCount(target: number) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    const t0 = performance.now();
    let raf = 0;
    const f = (n: number) => {
      const q = Math.min(1, (n - t0) / 650);
      const cur = Math.round(start + (target - start) * (1 - Math.pow(1 - q, 3)));
      setV(cur);
      from.current = cur;
      if (q < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

export default function Plans(p: Props) {
  const [plan, setPlan] = useState<"monthly" | "yearly">("yearly");
  const tog = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ left: 4, width: 0 });
  const amount = useCount(plan === "yearly" ? p.yearly : p.monthly);
  const save = p.monthly > 0 ? Math.round((1 - p.yearly / (p.monthly * 12)) * 100) : 0;

  useLayoutEffect(() => {
    const place = () => {
      const b = tog.current?.querySelector(`[data-p=${plan}]`) as HTMLElement | null;
      if (b) setKnob({ left: b.offsetLeft, width: b.offsetWidth });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [plan]);

  return (
    <>
      <div className="center">
        <div className="tog rv" ref={tog} role="tablist" aria-label="Billing">
          <i className="knob" style={{ left: knob.left, width: knob.width }} />
          <button data-p="monthly" className={plan === "monthly" ? "on" : ""} onClick={() => setPlan("monthly")} role="tab" aria-selected={plan === "monthly"}>Monthly</button>
          <button data-p="yearly" className={plan === "yearly" ? "on" : ""} onClick={() => setPlan("yearly")} role="tab" aria-selected={plan === "yearly"}>Yearly{save > 0 ? ` · save ${save}%` : ""}</button>
        </div>
      </div>
      <div className="plans">
        <div className="pl card rv l">
          <div className="name">Free</div>
          <div className="amt">₦0</div>
          <div className="note">Forever</div>
          <Link href={p.signupHref} className="btn l full">{p.ctaLabel}</Link>
          <ul>
            {["Notes, cases, videos", "Groups & community", "Mock trials with friends", `${p.free.assistant} AI questions a day`, `${p.free.documents} documents a day`, `${p.free.coach} Coach sessions a week`, `${p.free.voiceMin} min voice a day`].map((t) => (
              <li key={t}><Check />{t}</li>
            ))}
          </ul>
        </div>
        <div className="pl pro rv" style={{ transitionDelay: ".12s" }}>
          <span className="popular">MOST POPULAR</span>
          <div className="name"><Crown /> Pro</div>
          <div className="amt">₦{ngn(amount)}<span className="per"> / {plan === "yearly" ? "year" : "month"}</span></div>
          <div className="note">{plan === "yearly" ? `That's ₦${ngn(Math.round(p.yearly / 12))} a month` : `Switch to yearly and save ${save}%`}</div>
          <Link href={p.proHref} className="btn w full">Go Pro <ArrowRight /></Link>
          <ul>
            {["Everything in Free", "Unlimited AI Assistant", "Unlimited documents", "Unlimited Coach sessions", `${p.proVoiceMin} min voice a day`, "PRO badge on your profile"].map((t) => (
              <li key={t}><Check />{t}</li>
            ))}
          </ul>
        </div>
        <div className="pl card rv r" style={{ transitionDelay: ".24s" }}>
          <div className="name"><GraduationCap /> Project Supervisor</div>
          <div className="amt">₦{ngn(p.supervisor)}</div>
          <div className="note">Final-year project · {p.supervisorMonths} months</div>
          <Link href={p.svHref} className="btn l full">Learn more</Link>
          <ul>
            {["AI review of every chapter", "NALT citation checks", "Version history", "Link your lecturer", "Mock defence (viva)"].map((t) => (
              <li key={t}><Check />{t}</li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
