import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { BookOpen, Check, ChevronDown, CircleCheck, CreditCard, Crown, FileText, Gavel, Landmark, Mail, MessageSquare, Phone, ShieldCheck, Smartphone, Users } from "lucide-react";
import Countdown from "@/components/site/Countdown";
import { Words } from "@/components/site/bits";
import Plans from "@/components/site/pricing/Plans";
import Faq from "@/components/site/pricing/Faq";
import { proLimits, proPlans } from "@/lib/pro";
import { svPlans } from "@/lib/svBilling";
import { SIGNUP_HREF, WAITLIST_MODE } from "@/lib/waitlistMode";

export const metadata: Metadata = pageMeta(
  "Pricing · Legal Mouse",
  `Legal Mouse is free to start. Pro is ₦${proPlans().monthly.priceNgn.toLocaleString("en-NG")} a month or ₦${proPlans().yearly.priceNgn.toLocaleString("en-NG")} a year for unlimited AI questions, documents and Coach sessions. Paid in naira through Paystack, no automatic charges.`,
  "/pricing",
);

const ngn = (n: number) => `₦${n.toLocaleString("en-NG")}`;

export default function PricingPage() {
  const plans = proPlans();
  const limits = proLimits();
  const sv = svPlans().student;
  const free = {
    assistant: limits.assistant.free,
    documents: limits.documents.free,
    coach: limits.coach.free,
    voiceMin: Math.round(limits.voice.free / 60),
  };
  const proVoiceMin = Math.round((limits.voice.pro ?? 3600) / 60);
  const cta = WAITLIST_MODE ? "Join the waitlist" : "Get started";

  const rows: [typeof Users, string, string, string][] = [
    [MessageSquare, "AI Assistant", `${free.assistant} a day`, "Unlimited"],
    [FileText, "Documents in the Assistant", `${free.documents} a day`, "Unlimited"],
    [Gavel, "AI Coach sessions", `${free.coach} a week`, "Unlimited"],
    [Phone, "Voice calls with the mouse", `${free.voiceMin} min a day`, `${proVoiceMin} min a day`],
    [BookOpen, "Notes, cases, videos", "yes", "yes"],
    [Users, "Groups and community", "yes", "yes"],
    [Users, "Mock trials with friends", "yes", "yes"],
  ];
  const cell = (v: string) => (v === "yes" ? <Check /> : v);

  const faq: [string, string][] = [
    ["Will I be charged automatically?", "No. Pro does not renew by itself. Before it ends we remind you, and you choose whether to pay again."],
    ["How can I pay?", "Through Paystack: debit card, bank transfer or USSD. You get a receipt by email."],
    ["What happens when Pro ends?", "You go back to the free limits. Your notes, chats and projects stay."],
    ["Is Project Supervisor part of Pro?", `No. It is a separate plan for your final-year project: ${ngn(sv.priceNgn)} for ${sv.months} months.`],
    ["Do free limits reset?", "Yes. Assistant, document and voice limits reset every midnight (Nigeria time). Coach sessions reset every Monday."],
  ];

  return (
    <main>
      <section
        className="hero photo-hero price-hero"
        style={{ backgroundImage: "linear-gradient(180deg,#22003fdd 0%,#4a0090cc 55%,#2a0050f0 100%), url(/images/site/pricing-hero.webp)" }}
      >
        <div style={{ position: "relative", zIndex: 2, maxWidth: 820, margin: "0 auto" }}>
          <span className="badge rv in"><Crown /> Pricing · in naira, no surprises</span>
          <h1 className="hl">
            <Words text="Free to start." />
            <br />
            <Words text="Pro when you need more." start={0.42} />
          </h1>
          <p>
            Use Legal Mouse free every day. When you need more questions, documents or Coach sessions, go Pro from{" "}
            <b style={{ color: "#fff" }}>{ngn(plans.monthly.priceNgn)} a month</b>. No automatic charges, ever.
          </p>
          <div className="ctas">
            <a href="#plans" className="btn w">See the plans <ChevronDown /></a>
            <Link href={SIGNUP_HREF} className="btn g">{cta}</Link>
          </div>
        </div>
      </section>

      <section className="sec" id="plans">
        <div className="center">
          <div className="kick rv"><Crown /> Plans</div>
          <h2 className="h2 rv">Pick what fits your year.</h2>
        </div>
        <Plans
          monthly={plans.monthly.priceNgn}
          yearly={plans.yearly.priceNgn}
          supervisor={sv.priceNgn}
          supervisorMonths={sv.months}
          free={free}
          proVoiceMin={proVoiceMin}
          signupHref={SIGNUP_HREF}
          ctaLabel={cta}
          proHref={WAITLIST_MODE ? SIGNUP_HREF : "/pro"}
          svHref={WAITLIST_MODE ? SIGNUP_HREF : "/supervisor"}
        />
      </section>

      <section className="sec soft">
        <div className="center">
          <div className="kick rv"><CircleCheck /> Compare</div>
          <h2 className="h2 rv">Free vs Pro, line by line.</h2>
          <p className="lead rv" style={{ marginTop: 8 }}>The same limits you see in the app.</p>
        </div>
        <div className="tbl rv">
          <div className="tr th"><span>WHAT YOU GET</span><span>FREE</span><span className="pc">PRO</span></div>
          {rows.map(([Icon, t, f, p], k) => (
            <div key={t + k} className="tr rv" style={{ transitionDelay: `${k * 0.07}s` }}>
              <span className="feat"><Icon className="P" />{t}</span>
              <span>{cell(f)}</span>
              <span className="pc">{cell(p)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="sec center">
        <div className="kick rv"><ShieldCheck /> Safe payments</div>
        <h2 className="h2 rv">Pay the way you already pay.</h2>
        <p className="lead rv" style={{ marginTop: 8 }}>Secured by Paystack. Pro turns on the moment your payment is confirmed.</p>
        <div className="pay rv">
          <span><CreditCard /> Debit card</span>
          <span><Landmark /> Bank transfer</span>
          <span><Smartphone /> USSD</span>
          <span><Mail /> Email receipt</span>
        </div>
      </section>

      <section className="sec" style={{ paddingTop: 10, maxWidth: 900, margin: "0 auto" }}>
        <div className="kick rv"><MessageSquare /> Questions</div>
        <h2 className="h2 rv">Good to know</h2>
        <Faq items={faq} />
      </section>

      <div style={{ paddingTop: 40 }}>
        <div className="final-card rv">
          <div style={{ flex: 1 }}>
            <h2 className="h2" style={{ fontSize: "clamp(28px,3.4vw,38px)", marginTop: 0 }}>Start free on 1 January.</h2>
            <p style={{ opacity: 0.8, marginTop: 10 }}>Create your free account now. Go Pro whenever you&apos;re ready.</p>
            <Link href={SIGNUP_HREF} className="btn w" style={{ marginTop: 20 }}>{cta}</Link>
          </div>
          <Countdown label={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mouse-pop" src="/images/site/mouse.webp" alt="" />
        </div>
      </div>
    </main>
  );
}
