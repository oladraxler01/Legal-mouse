"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Gavel, GraduationCap, MessageSquare, Phone as PhoneIcon, Sparkles, Users } from "lucide-react";
import Phone, { type ScreenId } from "./Phone";

const ICONS = { assistant: Sparkles, coach: Gavel, trials: Users, supervisor: GraduationCap, notes: BookOpen, groups: MessageSquare, call: PhoneIcon, home: Sparkles };

export type Tool = { screen: ScreenId; name: string; title: string; text: string };

const GLOWS = ["#c9a2ff88", "#12002088", "#b06bff77", "#9b3dff77", "#e9d9ffee", "#c9a2ff88", "#6e00c188"];

/** As you scroll, the pinned phone changes to the tool you are reading about. */
export default function ToolScroller({ tools }: { tools: Tool[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.i))),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((r) => r && io.observe(r));
    return () => io.disconnect();
  }, []);
  return (
    <section className="scroller" id="tools-scroll">
      <div className="steps">
        {tools.map((t, i) => {
          const Icon = ICONS[t.screen];
          return (
            <div key={t.name} className={`step ${i === active ? "on" : ""}`} data-i={i} ref={(el) => { refs.current[i] = el; }}>
              <div className="num">
                0{i + 1}
                <i />
                <span><Icon /> {t.name}</span>
              </div>
              <h3>{t.title}</h3>
              <p>{t.text}</p>
            </div>
          );
        })}
      </div>
      <div className="pin">
        <div className="glow" style={{ background: `radial-gradient(${GLOWS[active % GLOWS.length]}, transparent 70%)` }} />
        <div className="prog">{tools.map((_, i) => <i key={i} className={i === active ? "on" : ""} />)}</div>
        <Phone screen={tools[active].screen} style={{ transform: `rotateY(${active % 2 ? -10 : 10}deg) rotateX(4deg)` }} />
      </div>
    </section>
  );
}
