"use client";

import { useEffect, useRef, useState } from "react";
import { Gavel, Sparkles } from "lucide-react";

const ANSWER =
  "In Adesanya v President of the Federal Republic of Nigeria, the Supreme Court held that the plaintiff lacked locus standi to challenge the appointment, because he showed no interest above that of the general public.";

/** The assistant answer types itself out when it scrolls into view. */
export function TypingAnswer() {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setN(ANSWER.length), 0);
      return () => clearTimeout(t);
    }
    let id: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      id = setInterval(() => {
        setN((c) => {
          if (c >= ANSWER.length) {
            clearInterval(id);
            return c;
          }
          return c + 2;
        });
      }, 28);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => {
      io.disconnect();
      if (id) clearInterval(id);
    };
  }, []);
  return (
    <div className="ans" ref={ref}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 700, fontSize: 12, color: "#6e00c1" }}>
        <Sparkles size={15} /> Legal Assistant
      </div>
      <p>
        {ANSWER.slice(0, n)}
        {n < ANSWER.length && <span className="caret" />}
      </p>
      <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
        <span className="tagp">Locus standi</span>
        <span className="tagp">Constitutional Law</span>
      </div>
    </div>
  );
}

const TABS = {
  FACTS:
    "A senator challenged the appointment of the chairman of the Federal Electoral Commission (FEDECO), arguing that the appointment broke the Constitution.",
  ISSUES: "Did the plaintiff, as a citizen and senator, have standing to bring the action?",
  RULE: "A plaintiff must show a sufficient interest in the matter, beyond that of the general public, to have locus standi.",
  DECISION: "The Supreme Court held that the plaintiff lacked locus standi, and the action failed.",
} as const;

/** Facts / Issues / Rule / Decision tabs. */
export function CaseTabs() {
  const [tab, setTab] = useState<keyof typeof TABS>("FACTS");
  return (
    <div className="tabs rv">
      <div className="side">
        <div className="case" style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 700, fontSize: 13, color: "var(--p)" }}>
          <Gavel size={16} /> Adesanya v President of FRN
        </div>
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => (
          <button key={t} className={t === tab ? "on" : ""} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="body">
        <div style={{ font: "700 11px var(--font-inter)", letterSpacing: ".14em", color: "#888" }}>{tab}</div>
        <p key={tab} className="txt">
          {TABS[tab]}
        </p>
      </div>
    </div>
  );
}
