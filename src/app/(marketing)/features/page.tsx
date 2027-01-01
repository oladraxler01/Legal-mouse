import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronDown, CircleCheck, Crown, Gavel, GraduationCap, MessageSquare, Phone as PhoneIcon, Scale, Sparkles, Users } from "lucide-react";
import Countdown from "@/components/site/Countdown";
import { Words, WordRotator } from "@/components/site/bits";
import HeroPhone from "@/components/site/features/HeroPhone";
import ToolScroller, { type Tool } from "@/components/site/features/ToolScroller";
import { proPlans } from "@/lib/pro";
import { SIGNUP_HREF, WAITLIST_MODE } from "@/lib/waitlistMode";

export const metadata: Metadata = pageMeta(
  "Features · Legal Mouse",
  "Seven tools for Nigerian law students: AI Legal Assistant, Moot Court Coach, mock trials, Project Supervisor with NALT checks, notes and authorities, study groups and voice calls.",
  "/features",
);

const CTA = WAITLIST_MODE ? "Join the waitlist" : "Get started";

const TOOLS: Tool[] = [
  { screen: "assistant", name: "AI Legal Assistant", title: "Ask anything. Drop in a judgment.", text: "Answers start from Nigerian law and show the page they came from. Attach a PDF, Word file or a photo of a textbook page." },
  { screen: "coach", name: "Moot Court Coach", title: "Argue before an AI judge.", text: "The judge interrupts, opposing counsel objects, and you get a written judgment with a score and what to fix." },
  { screen: "trials", name: "Mock trials with friends", title: "A virtual courtroom for your class.", text: "Book a trial, share the invite link, pick seats and argue live with audio. The creator runs each stage of the trial." },
  { screen: "supervisor", name: "Project Supervisor", title: "A supervisor who reads every chapter.", text: "Chapter reviews, NALT citation checks, version history and a mock defence before the real one." },
  { screen: "notes", name: "Notes & Authorities", title: "Every course, every authority.", text: "Summary notes in 25 course folders, a library of cases and statutes, templates and a Latin maxim every day." },
  { screen: "groups", name: "Groups & Community", title: "Study together.", text: "Private study groups with chat and voice notes, plus a Q&A community of law students across Nigeria." },
  { screen: "call", name: "Talk to the mouse", title: "Call Legal Mouse.", text: "Ask questions out loud and get answers back by voice, hands-free." },
];

const GLANCE: [typeof Sparkles, string, string[]][] = [
  [Sparkles, "AI Legal Assistant", ["Answers with sources", "Reads PDFs, Word and photos", "Never invents a case"]],
  [Gavel, "Moot Court Coach", ["Speak or type", "Criminal and civil cases", "Judgment and score"]],
  [Users, "Mock trials", ["Seat map and invites", "Live audio", "Exhibits and stages"]],
  [GraduationCap, "Project Supervisor", ["Chapter reviews", "NALT citation checks", "Mock defence (viva)"]],
  [BookOpen, "Notes & Authorities", ["25 course folders", "Cases and statutes", "Legal templates"]],
  [MessageSquare, "Groups & Community", ["Study groups", "Voice notes", "Q&A community"]],
  [PhoneIcon, "Talk to the mouse", ["Live voice calls", "Ask out loud", "Hands-free revision"]],
];

const ngn = (n: number) => `₦${n.toLocaleString("en-NG")}`;

export default function FeaturesPage() {
  const monthly = proPlans().monthly.priceNgn;
  return (
    <main>
      <section className="hero feat-hero">
        <div className="blob" />
        <div className="copy">
          <span className="badge rv in"><Scale /> Features · 100 Level to Bar Finals</span>
          <h1 className="hl">
            <Words text="Every tool you need," />
            <br />
            <Words text="in one" start={0.5} /> <Words text="smart" start={0.66} className="grad" /> <Words text="app." start={0.74} />
          </h1>
          <div className="sub">Seven tools for <WordRotator words={["your notes", "moot court", "your project", "mock trials", "study groups"]} /></div>
          <p>Watch the phone: this is the real app. Scroll down and each tool opens on the screen.</p>
          <div className="ctas">
            <Link href={SIGNUP_HREF} className="btn w">{CTA} <ArrowRight /></Link>
            <a href="#tools" className="btn g"><ChevronDown /> Explore the tools</a>
          </div>
          <div style={{ marginTop: 34 }}><Countdown /></div>
        </div>
        <HeroPhone>
          <div className="fcard f1">
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}><Sparkles color="#6e00c1" /><b>AI Assistant</b></div>
            <div style={{ color: "#555", marginTop: 6, lineHeight: 1.5 }}>Provocation fails where the accused had time to cool down.</div>
            <span className="tagp" style={{ marginTop: 6 }}>From your document · p. 9</span>
          </div>
          <div className="fcard f2">
            <div style={{ fontSize: 10, fontWeight: 700, color: "#888", letterSpacing: ".1em" }}>JUDGMENT</div>
            <b style={{ display: "block", marginTop: 3 }}>Appeal allowed</b>
            <div style={{ color: "#1a7f37", fontWeight: 700, marginTop: 4 }}>Score 82 / 100</div>
          </div>
          <div className="fcard f3">
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ width: 38, height: 38, borderRadius: "50%", border: "4px solid #6e00c1", borderRightColor: "#eee", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 10 }}>78%</div>
              <div><b>Chapter 3</b><div style={{ color: "#888", fontSize: 11 }}>2 fixes left</div></div>
            </div>
          </div>
        </HeroPhone>
      </section>

      <section className="sec" id="tools" style={{ paddingBottom: 20 }}>
        <div className="kick rv"><Sparkles /> Tool by tool</div>
        <h2 className="h2 rv" style={{ maxWidth: 700 }}>Scroll, and each tool opens on the phone.</h2>
      </section>
      <ToolScroller tools={TOOLS} />

      <section className="sec soft">
        <div className="center">
          <div className="kick rv"><CircleCheck /> At a glance</div>
          <h2 className="h2 rv">Everything inside Legal Mouse</h2>
        </div>
        <div className="grid4">
          {GLANCE.map(([Icon, t, l], k) => (
            <div key={t} className="card rv" style={{ transitionDelay: `${k * 0.08}s` }}>
              <span className="ico"><Icon /></span>
              <b>{t}</b>
              <div className="bullets">{l.map((x) => <div key={x}>· {x}</div>)}</div>
            </div>
          ))}
          <Link href="/pricing" className="promo rv" style={{ transitionDelay: ".56s" }}>
            <Crown size={22} />
            <b className="h" style={{ fontSize: 20, marginTop: 10 }}>Free to start</b>
            <div style={{ opacity: 0.85, fontSize: 13.5, marginTop: 6 }}>Pro from {ngn(monthly)} a month for unlimited use.</div>
            <span style={{ marginTop: 14, fontWeight: 700, display: "flex", gap: 6, alignItems: "center" }}>See pricing <ArrowRight size={16} /></span>
          </Link>
        </div>
      </section>

      <div style={{ paddingTop: 90 }}>
        <div className="final-card rv">
          <div style={{ flex: 1 }}>
            <h2 className="h2" style={{ fontSize: "clamp(28px,3.4vw,38px)", marginTop: 0 }}>All seven tools. One app. ₦0 to start.</h2>
            <p style={{ opacity: 0.8, marginTop: 10 }}>Free to start. Create your account in a minute.</p>
            <Link href={SIGNUP_HREF} className="btn w" style={{ marginTop: 20 }}>{CTA} <ArrowRight /></Link>
          </div>
          <Countdown label={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mouse-pop" src="/images/site/mouse.webp" alt="" />
        </div>
      </div>
    </main>
  );
}
