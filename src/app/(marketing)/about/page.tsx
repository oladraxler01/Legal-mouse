import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import fs from "node:fs";
import path from "node:path";
import { ArrowRight, Calendar, Heart, Mail, Quote, Scale, ShieldCheck, Smartphone, Target, Users, Landmark } from "lucide-react";
import Countdown from "@/components/site/Countdown";
import { Words } from "@/components/site/bits";
import Chaos from "@/components/site/about/Chaos";
import PhotoWheel from "@/components/site/about/PhotoWheel";
import { SIGNUP_HREF, WAITLIST_MODE } from "@/lib/waitlistMode";

export const metadata: Metadata = pageMeta(
  "About · Legal Mouse",
  "Legal Mouse is built by law students, for law students in Nigeria. Our mission: make excellent legal education reachable for every Nigerian law student.",
  "/about",
);

const VALUES = [
  { icon: Scale, t: "Nigerian law first", d: "Answers start from the 1999 Constitution, Nigerian statutes and decisions of our courts, not foreign textbooks." },
  { icon: ShieldCheck, t: "Never invent a case", d: "If the AI is not sure a case or citation is real, it says so. A made-up authority can cost you marks." },
  { icon: Heart, t: "Students first", d: "Free to start, fair prices in naira, and no automatic charges. You pay only when you choose to." },
  { icon: Smartphone, t: "Built for your phone", d: "Works on everyday phones and slow data, installs like an app, and keeps going when the network drops." },
];
const ROAD = [
  { c: "done", t: "Waitlist opens", d: "Students sign up early and invite classmates." },
  { c: "done", t: "Ambassador testing", d: "Student ambassadors test every tool and tell us what to fix." },
  { c: "now", t: "1 January 2027", d: "Doors open to everyone on the waitlist." },
  { c: "", t: "Next", d: "Native apps, more courses and Law School tools." },
];
const UNIS = ["UNILAG", "University of Ibadan", "OAU Ile-Ife", "UNN Nsukka", "ABU Zaria", "UNIBEN", "LASU", "Nigerian Law School", "UNIPORT", "BUK Kano", "UNIZIK", "UNILORIN"];

/** Team photos: any image dropped into public/images/team shows up in the gallery, in file-name order. */
function teamPhotos() {
  try {
    const dir = path.join(process.cwd(), "public", "images", "team");
    return fs
      .readdirSync(dir)
      .filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))
      .sort()
      .map((f) => {
        const name = f.replace(/\.[a-z]+$/i, "").replace(/^\d+[-_ ]*/, "").replace(/[-_]+/g, " ").trim();
        return { src: `/images/team/${f}`, alt: name ? `${name}, Legal Mouse team` : "Legal Mouse team member" };
      });
  } catch {
    return [];
  }
}

export default function AboutPage() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const cta = WAITLIST_MODE ? "Join the waitlist" : "Get started";
  return (
    <main>
      <section
        className="hero photo-hero about-hero"
        style={{ backgroundImage: "linear-gradient(100deg,#1c0036f2 0%,#3a0070d9 45%,#6e00c199 100%), url(/images/site/about-hero.webp)" }}
      >
        <div className="copy">
          <div className="kick" style={{ color: "#e9d9ff" }}><Heart /> About Legal Mouse</div>
          <h1 className="hl">
            <Words text="Built by law students," />
            <br />
            <Words text="for law students." start={0.5} />
          </h1>
          <p>We sat through the same 300-page scanned PDFs, the same scramble the night before moot court and the same NALT corrections on our projects. So we built the app we wished we had.</p>
          <div className="ctas">
            <Link href={SIGNUP_HREF} className="btn w">{cta} <ArrowRight /></Link>
            <Link href="/features" className="btn g">See the features</Link>
          </div>
        </div>
        <Chaos />
      </section>

      <div className="statbar">
        <div><div className="v"><span data-count="25">0</span></div><div className="k">course folders</div></div>
        <div><div className="v"><span data-count="7">0</span></div><div className="k">study tools</div></div>
        <div><div className="v">₦<span data-count="0">0</span></div><div className="k">to get started</div></div>
      </div>

      <section className="sec split">
        <div className="grow rv l">
          <div className="kick"><Quote /> Our story</div>
          <h2 className="h2">Studying law in Nigeria shouldn&apos;t feel like this.</h2>
          <div className="lead" style={{ marginTop: 20, display: "grid", gap: 14, fontSize: 15.5 }}>
            <p>Notes passed around as blurry photos. Cases you can&apos;t find unless a senior shares them. Moot court practice only when the faculty organises one.</p>
            <p>Legal Mouse puts all of it in one place: clear notes for every course, the authorities behind them, an AI that answers from Nigerian law, and a courtroom you can walk into any time.</p>
          </div>
        </div>
        <div className="grow story-img rv r">
          <div className="pic" style={{ backgroundImage: "url(/images/site/about-story.webp)" }} />
          <div className="quote float">
            <div className="serif" style={{ fontSize: 22, fontStyle: "italic" }}>“Audi alteram partem.”</div>
            <div style={{ fontSize: 12.5, color: "#888", marginTop: 6 }}>Hear the other side. The first rule of fair hearing, and the first maxim in the app.</div>
          </div>
        </div>
      </section>

      <section className="sec soft">
        <div className="center">
          <div className="kick rv"><Target /> Our mission</div>
          <h2 className="h2 rv mx" style={{ maxWidth: 820 }}>Make excellent legal education reachable for every Nigerian law student.</h2>
        </div>
        <div className="grid4">
          {VALUES.map(({ icon: Icon, t, d }, k) => (
            <div key={t} className="card rv" style={{ transitionDelay: `${k * 0.12}s` }}>
              <span className="ico"><Icon /></span>
              <b>{t}</b>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sec">
        <div className="kick rv"><Calendar /> The road so far</div>
        <h2 className="h2 rv">From waitlist to launch day.</h2>
        <div className="tl">
          <div className="line"><i /></div>
          {ROAD.map((r, i) => (
            <div key={r.t} className={`pt ${r.c}`} style={{ transitionDelay: `${0.3 + i * 0.45}s` }}>
              <span className="dot" />
              <b>{r.t}</b>
              <p>{r.d}</p>
            </div>
          ))}
        </div>
      </section>

      <div style={{ borderTop: "1px solid var(--line)" }}>
        <div className="mq-title">FOR LAW STUDENTS AT EVERY NIGERIAN UNIVERSITY</div>
        <div className="mq">
          <div className="t">
            {[...UNIS, ...UNIS].map((u, i) => (
              <span key={i} className="u"><Landmark /> {u}</span>
            ))}
          </div>
        </div>
      </div>

      <section className="sec" style={{ paddingBottom: 40 }}>
        <div className="center">
          <div className="kick rv"><Users /> The people behind it</div>
          <h2 className="h2 rv">Meet the Legal Mouse team.</h2>
          <p className="lead rv" style={{ marginTop: 8 }}>The team, our ambassadors and campus events.</p>
        </div>
        <PhotoWheel photos={teamPhotos()} />
      </section>

      <section className="sec" id="contact" style={{ paddingTop: 30 }}>
        <div className="contact rv s">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="m float" src="/images/site/mouse.webp" alt="" />
          <div style={{ flex: 1 }}>
            <h2 className="h2" style={{ fontSize: "clamp(26px,3vw,36px)", marginTop: 0 }}>Questions, ideas or want to help?</h2>
            <p style={{ opacity: 0.8, marginTop: 8 }}>Talk to the Legal Mouse team. We read everything.</p>
            <div style={{ display: "flex", gap: 12, marginTop: 22, flexWrap: "wrap" }}>
              {email && <a href={`mailto:${email}`} className="btn w"><Mail /> Contact us</a>}
              <Link href={SIGNUP_HREF} className={email ? "btn g" : "btn w"}>{cta}</Link>
            </div>
          </div>
          <Countdown label={false} />
        </div>
      </section>
    </main>
  );
}
