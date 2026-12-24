"use client";

import { useEffect, useState } from "react";
import { BookOpen, Clock, FileText, FileX, Gavel, GraduationCap, MessageSquare, Phone, Sparkles, Users, WifiOff } from "lucide-react";

const CHIPS = [
  { icon: FileX, t: "Criminal Law (scanned).pdf", x: -150, y: -120 },
  { icon: MessageSquare, t: "Class WhatsApp · 1,204 unread", x: 150, y: -150 },
  { icon: FileText, t: "Contract notes FINAL v3.docx", x: -170, y: 40 },
  { icon: Clock, t: "Moot court is tomorrow", x: 160, y: 70 },
  { icon: WifiOff, t: "Download failed", x: -60, y: 170 },
  { icon: BookOpen, t: "Borrowed textbook · 2 days", x: 90, y: 190 },
];
const ORBS = [Sparkles, Gavel, BookOpen, GraduationCap, Users, Phone];

/** Scattered study stress gathers into the Legal Mouse logo, then repeats. */
export default function Chaos() {
  const [tidy, setTidy] = useState(false);
  const [angles, setAngles] = useState<number[]>(CHIPS.map((_, i) => (i % 2 ? 8 : -8)));
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setTidy(true), 0);
      return () => clearTimeout(t);
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const cycle = () => {
      setTidy(false);
      setAngles(CHIPS.map(() => Math.random() * 24 - 12));
      timers.push(setTimeout(() => setTidy(true), 2600));
      timers.push(setTimeout(cycle, 9000));
    };
    timers.push(setTimeout(cycle, 0));
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <div className={`chaos ${tidy ? "tidy" : ""}`} aria-hidden>
      {CHIPS.map(({ icon: Icon, t, x, y }, i) => (
        <div
          key={t}
          className="chip"
          style={{ transform: tidy ? "translate(-50%,-50%) scale(.3)" : `translate(-50%,-50%) translate(calc(${x}px * var(--cs,1)), calc(${y}px * var(--cs,1))) rotate(${angles[i]}deg)` }}
        >
          <Icon />
          {t}
        </div>
      ))}
      <div className="ring2">
        {ORBS.map((Icon, i) => {
          const a = (i * 60 * Math.PI) / 180;
          return (
            <span key={i} className="orb" style={{ left: 128 + 150 * Math.cos(a), top: 128 + 150 * Math.sin(a) }}>
              <Icon />
            </span>
          );
        })}
      </div>
      <div className="mark">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="" />
      </div>
    </div>
  );
}
