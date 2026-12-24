"use client";

import { forwardRef, useEffect, useState } from "react";
import {
  BookOpen, CircleCheck, FileText, Flame, Gavel, GraduationCap, MessageSquare, Mic, NotebookPen, Paperclip, PhoneOff, Scale, Search, Send, Sparkles, Users, Video,
} from "lucide-react";

export type ScreenId = "home" | "assistant" | "coach" | "trials" | "supervisor" | "notes" | "groups" | "call";

export const HOME_ICONS = [
  { icon: Sparkles, t: "Assistant" },
  { icon: NotebookPen, t: "Notes" },
  { icon: Scale, t: "Authorities" },
  { icon: Gavel, t: "Coach" },
  { icon: Video, t: "Videos" },
  { icon: Users, t: "Groups" },
  { icon: MessageSquare, t: "Community" },
  { icon: GraduationCap, t: "Supervisor" },
];

const Bar = () => (
  <div className="sb">
    <b>9:41</b>
    <span>●●● ▮</span>
  </div>
);

function Reply({ on }: { on: boolean }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => setDone(true), 2400);
    return () => {
      clearTimeout(id);
      setDone(false);
    };
  }, [on]);
  return (
    <div className={`bot t2 reply ${done ? "done" : ""}`}>
      <span className="dots"><i /><i /><i /></span>
      <span className="ans">
        <b>Ratio:</b> provocation fails where the accused had time to cool down.
        <br />
        <span className="tagp" style={{ marginTop: 6 }}>From your document · p. 9</span>
      </span>
    </div>
  );
}

function Screen({ id, on, children }: { id: ScreenId; on: boolean; children: React.ReactNode }) {
  return (
    <div className={`screen ${on ? "on" : ""}`} data-s={id} aria-hidden={!on}>
      {children}
    </div>
  );
}

type Props = { screen: ScreenId; pressed?: number | null; className?: string; style?: React.CSSProperties; tap?: React.ReactNode };

/** A phone showing real Legal Mouse screens. Only the active screen is visible. */
const Phone = forwardRef<HTMLDivElement, Props>(function Phone({ screen, pressed = null, className = "", style, tap }, ref) {
  const s = (id: ScreenId) => screen === id;
  return (
    <div className={`phone ${className}`} style={style} ref={ref} aria-hidden>
      <div className="notch" />
      <div className="scr">
        <Screen id="home" on={s("home")}>
          <Bar />
          <div className="pad">
            <div className="row">
              <div>
                <b className="h" style={{ fontSize: 17 }}>Legal Mouse</b>
                <div className="mut">Welcome back, Ada · <Flame size={11} color="#ff7a00" style={{ verticalAlign: -1 }} />4</div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="av"><img src="/images/site/mouse.webp" alt="" /></span>
            </div>
            <div className="search"><Search size={13} /> Search cases, notes…</div>
            <div className="pgrid">
              {HOME_ICONS.map(({ icon: Icon, t }, k) => (
                <div key={t} className={`pic ${pressed === k ? "press" : ""}`} data-k={k}>
                  <span><Icon /></span>
                  {t}
                </div>
              ))}
            </div>
            <div className="mini">
              <div className="k">CONTINUE</div>
              <b>State v. Okoro · Moot court</b>
              <div className="bar"><i style={{ width: "62%" }} /></div>
            </div>
            <div className="mini">
              <div className="k">LATIN MAXIM</div>
              <i className="serif" style={{ fontSize: 15 }}>Audi alteram partem</i>
              <div className="mut">Hear the other side.</div>
            </div>
          </div>
        </Screen>

        <Screen id="assistant" on={s("assistant")}>
          <Bar />
          <div className="ptop"><Sparkles /><b>AI Assistant</b></div>
          <div className="pad chat">
            <div className="file"><FileText /><span>Okoro v State.pdf</span></div>
            <div className="me t1">What was the ratio in this case?</div>
            <Reply on={s("assistant")} />
          </div>
          <div className="inp"><Paperclip size={15} /><span>Ask about Nigerian law…</span><span className="send"><Send size={14} /></span></div>
        </Screen>

        <Screen id="coach" on={s("coach")}>
          <Bar />
          <div className="dark-scr">
            <div className="k" style={{ color: "#c9a2ff" }}>STATE v. OKORO · TRIAL</div>
            <b className="h" style={{ fontSize: 16, display: "block", marginTop: 4 }}>Your turn, counsel</b>
            <div className="bub t1">“My Lord, the accused had no time to cool down…”</div>
            <div className="bub b t2"><b>Bench:</b> Which authority supports that?</div>
            <div className="score t3">Judgment · <b>82 / 100</b></div>
            <div className="mic">
              <span className="m"><Mic size={18} /></span>
              <div className="wave">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 60}ms` }} />)}</div>
            </div>
          </div>
        </Screen>

        <Screen id="trials" on={s("trials")}>
          <Bar />
          <div className="ptop"><Users /><b>Mock trial · State v. Okoro</b></div>
          <div className="pad">
            <div className="k" style={{ marginTop: 4 }}>PICK YOUR SEAT</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 7, marginTop: 6 }}>
              {["Judge", "Prosecution", "Defence", "Witness", "Clerk", "Registrar", "Jury", "Jury", "Jury"].map((t, k) => (
                <div key={k} className={`seat ${k < 3 ? `taken t${k + 1}` : ""}`}>{t}</div>
              ))}
            </div>
            <div className="mini t3" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span><b>Starts Fri 6:00 pm</b><div className="mut">5 of 9 seats taken</div></span>
              <span style={{ background: "#6e00c1", color: "#fff", borderRadius: 9, padding: "6px 10px", fontSize: 10, fontWeight: 700 }}>Invite</span>
            </div>
          </div>
        </Screen>

        <Screen id="supervisor" on={s("supervisor")}>
          <Bar />
          <div className="ptop"><GraduationCap /><b>Project Supervisor</b></div>
          <div className="pad">
            <div className="mini" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div className="ring">
                <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="none" stroke="#eee" strokeWidth="4" /><circle className="arc" cx="18" cy="18" r="15" fill="none" stroke="#6e00c1" strokeWidth="4" strokeLinecap="round" strokeDasharray="94" transform="rotate(-90 18 18)" /></svg>
                <b>78%</b>
              </div>
              <div><b style={{ fontSize: 12.5 }}>Chapter 2</b><div className="mut">Literature Review</div></div>
            </div>
            <div className="li t1"><CircleCheck /> Objectives match questions</div>
            <div className="li t2"><CircleCheck /> Structure is clear</div>
            <div className="li w t3">△ Footnote 14: NALT style</div>
          </div>
        </Screen>

        <Screen id="notes" on={s("notes")}>
          <Bar />
          <div className="ptop"><BookOpen /><b>Summary Notes</b></div>
          <div className="pad">
            {["Legal Method", "Criminal Law", "Law of Contract", "Land Law", "Law of Evidence", "Equity & Trusts"].map((t, i) => (
              <div key={t} className="li f" style={{ animationDelay: `${i * 90}ms` }}>
                <span className="fi"><BookOpen /></span>{t}<span style={{ marginLeft: "auto", color: "#aaa" }}>›</span>
              </div>
            ))}
          </div>
        </Screen>

        <Screen id="groups" on={s("groups")}>
          <Bar />
          <div className="ptop"><MessageSquare /><b>300L Contract</b></div>
          <div className="pad chat">
            <div className="bot">Who has notes on consideration?</div>
            <div className="me t1">Sending now 📎</div>
            <div className="bot t2">Thank you!! 🙏</div>
          </div>
        </Screen>

        <Screen id="call" on={s("call")}>
          <div className="callbg">
            <Bar />
            <div style={{ textAlign: "center", paddingTop: 40 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <div className="pulse"><img src="/images/site/mouse.webp" alt="" /></div>
              <b className="h" style={{ display: "block", marginTop: 16, fontSize: 17 }}>Legal Mouse</b>
              <div style={{ opacity: 0.75, fontSize: 11 }}>Voice call</div>
              <div className="wave lg">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 50}ms` }} />)}</div>
              <span className="endcall"><PhoneOff size={20} /></span>
            </div>
          </div>
        </Screen>
        {tap}
      </div>
    </div>
  );
});

export default Phone;
