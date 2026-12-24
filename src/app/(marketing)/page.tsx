import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import {
  ArrowRight, BookOpen, Building2, ChevronDown, CircleCheck, Gavel, GraduationCap, Landmark, Library, MessageSquare, Play, RefreshCw, Scale, Users,
} from "lucide-react";
import Countdown from "@/components/site/Countdown";
import { Words, WordRotator } from "@/components/site/bits";
import { CaseTabs, TypingAnswer } from "@/components/site/home/HomeBits";
import { SIGNUP_HREF, WAITLIST_MODE } from "@/lib/waitlistMode";
import { SITE } from "@/lib/seo";

export const metadata: Metadata = pageMeta(
  "Legal Mouse · The study app for Nigerian law students",
  "Summary notes for every LL.B. course, Nigerian cases and statutes, an AI legal assistant, moot court practice and a project supervisor. Launching 1 January 2027.",
  "/",
);

const CTA = WAITLIST_MODE ? "Join the Waitlist" : "Create your account";
const UNIS = ["UNILAG", "University of Ibadan", "OAU Ile-Ife", "UNN Nsukka", "ABU Zaria", "UNIBEN", "LASU", "Nigerian Law School", "UNIPORT", "BUK Kano", "UNIZIK", "UNILORIN"];
const TOOLS = [
  { icon: BookOpen, t: "Summary Notes", d: "Clear notes for every course, from Legal Method to Jurisprudence, sorted into folders.", l: "Open Notes" },
  { icon: Library, t: "Authorities", d: "Cases and statutes in one library, with a Latin maxim every day.", l: "Browse authorities" },
  { icon: Gavel, t: "Moot Court Coach", d: "Argue before an AI judge and opposing counsel, then get a written judgment.", l: "Start practising" },
  { icon: Users, t: "Mock trials with friends", d: "Book a trial, pick your seats and argue live in a virtual courtroom.", l: "Plan a trial" },
  { icon: GraduationCap, t: "Project Supervisor", d: "Chapter-by-chapter review, NALT citation checks and a mock defence.", l: "See Supervisor" },
  { icon: MessageSquare, t: "Groups & Community", d: "Private study groups with chat and voice notes, plus a Q&A community.", l: "Find a group" },
];
const LEVELS = [
  ["100–200 Level", "Legal Method, Nigerian Legal System"],
  ["300 Level", "Contract, Torts, Criminal Law"],
  ["400–500 Level", "Land Law, Evidence, Equity"],
  ["Law School", "Civil & Criminal Litigation, Property, Corporate, Ethics"],
];

// Tells search engines what Legal Mouse is (shown as structured data, not on the page).
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE}/#org`, name: "Legal Mouse", url: SITE, logo: `${SITE}/brand/logo-mark.png` },
    { "@type": "WebSite", "@id": `${SITE}/#site`, name: "Legal Mouse", url: SITE, inLanguage: "en-NG", publisher: { "@id": `${SITE}/#org` } },
    {
      "@type": "SoftwareApplication",
      name: "Legal Mouse",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, Android, iOS",
      url: SITE,
      description: "The study app for Nigerian law students: notes for every LL.B. course, Nigerian authorities, an AI legal assistant, moot court practice and a project supervisor.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "NGN" },
      audience: { "@type": "EducationalAudience", educationalRole: "student", geographicArea: "Nigeria" },
    },
  ],
};

export default function HomePage() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
      <section className="hero home-hero">
        <div className="hero-photo" style={{ backgroundImage: "url(/images/courtroom-hero.png)" }} />
        <div className="shade" />
        <div className="inner">
          <span className="badge rv in">
            <Scale /> For Nigerian law students · LL.B. to Law School
          </span>
          <h1 className="hl">
            <Words text="Master the Law with" />
            <br />
            <Words text="Precision" start={0.55} className="grad" />
          </h1>
          <div className="sub">
            Notes · Cases · <WordRotator words={["Moot court", "Your final-year project", "Mock trials", "Study groups"]} />
          </div>
          <p>Every course, every authority and every practice tool a Nigerian law student needs, in one app.</p>
          <div className="ctas">
            <Link href={SIGNUP_HREF} className="btn w">
              {CTA} <ArrowRight />
            </Link>
            <Link href="/features" className="btn g">
              <Play /> Watch the tour
            </Link>
          </div>
          <div style={{ marginTop: 40 }}>
            <Countdown colons />
          </div>
        </div>
        <div className="scroll-hint">
          SCROLL
          <ChevronDown size={18} className="float" />
        </div>
      </section>

      <div className="mq-title">FOR LAW STUDENTS AT EVERY NIGERIAN UNIVERSITY</div>
      <div className="mq">
        <div className="t">
          {[...UNIS, ...UNIS].map((u, i) => (
            <span key={i} className="u">
              <Landmark /> {u}
            </span>
          ))}
        </div>
      </div>

      <section className="sec split">
        <div className="grow rv l">
          <div className="kick">Intelligence</div>
          <h2 className="h2">AI-Powered Research, Refined.</h2>
          <p className="lead" style={{ marginTop: 14 }}>
            Ask about any Nigerian case or statute, or drop in a judgment. The AI Legal Assistant pulls out the holding, explains hard terms and shows the page it came from.
          </p>
          <ul className="checks">
            <li><CircleCheck /> Answers start from the 1999 Constitution, Nigerian statutes and our courts</li>
            <li><CircleCheck /> Attach a PDF, Word file or a photo of a page</li>
            <li><CircleCheck /> Never invents a case: if unsure, it says so</li>
          </ul>
        </div>
        <div className="research rv r">
          <div className="bg" style={{ backgroundImage: "url(/images/courtroom-hero.png)" }} />
          <TypingAnswer />
        </div>
      </section>

      <section className="sec soft">
        <div className="center">
          <div className="kick rv">Structure &amp; Discourse</div>
          <h2 className="h2 rv">Every tool you need, in one place.</h2>
        </div>
        <div className="grid3">
          {TOOLS.map(({ icon: Icon, t, d, l }, i) => (
            <Link href="/features" key={t} className="card rv" style={{ transitionDelay: `${i * 0.08}s` }}>
              <span className="ico"><Icon /></span>
              <b>{t}</b>
              <p>{d}</p>
              <span className="more">{l} <ArrowRight /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="sec">
        <div className="center">
          <div className="kick rv">The Curator Experience</div>
          <h2 className="h2 rv">Deconstruct Complexity.</h2>
          <p className="lead rv" style={{ marginTop: 10 }}>Every case broken into Facts, Issues, Rule and Decision. Tap to switch.</p>
        </div>
        <CaseTabs />
      </section>

      <section className="sec band split">
        <div className="grow rv l">
          <div className="kick">Built for Nigeria</div>
          <h2 className="h2">Built for the Nigerian Curriculum.</h2>
          <p className="lead" style={{ marginTop: 14 }}>
            Notes follow the LL.B. courses taught across Nigerian universities and the Nigerian Law School, from 100 Level to Bar Finals.
          </p>
          <div style={{ display: "grid", gap: 12, marginTop: 22 }}>
            <div className="glass"><Building2 /><div><b>Course-aligned folders</b><div style={{ fontSize: 13, color: "#ffffffa0", marginTop: 2 }}>25 course folders, from Legal Method to Oil and Gas Law.</div></div></div>
            <div className="glass"><RefreshCw /><div><b>NALT citations</b><div style={{ fontSize: 13, color: "#ffffffa0", marginTop: 2 }}>Project Supervisor checks your citations against the NALT style.</div></div></div>
          </div>
        </div>
        <div className="levels">
          {LEVELS.map(([t, d], i) => (
            <div key={t} className="rv" style={{ transitionDelay: `${i * 0.12}s` }}>
              <b className="h" style={{ fontSize: 18 }}>{t}</b>
              <div style={{ fontSize: 12.5, color: "#ffffffa0", marginTop: 6, lineHeight: 1.5 }}>{d}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="sec center">
        <div className="kick rv">By the numbers</div>
        <div className="nums">
          <div className="rv"><div className="v"><span data-count="25">0</span></div><div className="k">Course folders</div></div>
          <div className="rv" style={{ background: "var(--pl)", transitionDelay: ".1s" }}><div className="v P"><span data-count="7">0</span></div><div className="k">Study tools</div></div>
          <div className="rv" style={{ transitionDelay: ".2s" }}><div className="v">₦<span data-count="0">0</span></div><div className="k">To get started</div></div>
          <div className="rv" style={{ transitionDelay: ".3s" }}><div className="v">1 Jan</div><div className="k">Launch day</div></div>
        </div>
      </section>

      <section className="final-photo">
        <div className="hero-photo" style={{ backgroundImage: "url(/images/courtroom-hero.png)" }} />
        <div className="shade" />
        <div className="inner rv">
          <h2 className="h2" style={{ fontSize: "clamp(32px,4vw,46px)" }}>Join the Future of Legal Intelligence</h2>
          <p style={{ opacity: 0.8, marginTop: 12, fontSize: 16 }}>Be first through the doors on 1 January 2027.</p>
          <div style={{ display: "flex", justifyContent: "center" }}><Countdown label={false} colons /></div>
          <Link href={SIGNUP_HREF} className="btn w" style={{ marginTop: 28 }}>
            {CTA} <ArrowRight />
          </Link>
        </div>
      </section>
    </main>
  );
}
