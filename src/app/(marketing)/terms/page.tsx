import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import LegalPage from "@/components/site/LegalPage";

export const metadata: Metadata = pageMeta("Terms of Use · Legal Mouse", "The rules for using Legal Mouse, the study app for Nigerian law students.", "/terms");

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      updated="1 January 2027"
      intro="These terms explain the rules for using Legal Mouse, a study platform for law students in Nigeria. By creating an account or using the app, you agree to them. If you do not agree, please do not use Legal Mouse."
      sections={[
        { h: "Who can use Legal Mouse", p: ["You must give true details when you sign up, keep your password private, and use only your own account. You are responsible for what happens on your account. Tell us quickly if you think someone else is using it."] },
        { h: "For study only, not legal advice", p: ["Legal Mouse helps you learn. Notes, summaries, case and statute content, and AI answers are study aids. They are not legal advice and must not be relied on for a real legal matter. Always check important points against the original law reports, statutes and your lecturers' guidance."] },
        { h: "AI features", p: ["Some features use artificial intelligence (for example the assistant, the coach, the AI judge and project review). AI can make mistakes, including about cases and citations. Check what it says before you use it in an assignment, exam or project. Do not submit AI output as your own work where your school does not allow it."] },
        { h: "Free and paid plans", p: ["Many features are free. Some features or courses need a paid plan. Prices are shown in naira before you pay. Payments are handled by Paystack. We do not charge you automatically: you pay only when you choose to. If a payment goes wrong, contact us and we will look into it."] },
        { h: "What you must not do", p: [[
          "Share, sell or copy paid content outside the app, or share your account to give others free access.",
          "Upload anything you do not have the right to share, or anything unlawful, abusive or misleading.",
          "Harass or impersonate other students in Community, groups, mock trials or chats.",
          "Try to break, overload or get around the app's security or limits.",
        ]] },
        { h: "Content you add", p: ["You keep ownership of notes, files, posts and projects you add. You allow Legal Mouse to store and show them so the features work (for example, showing a post in Community, or a project to your supervisor). Files you contribute for others to use may be reviewed before they are shared. We may remove content that breaks these terms."] },
        { h: "Campus Race and ambassadors", p: ["Campus Race counts and prizes follow the rules shown in the app at the time. We may remove referrals that look fake or that break these terms, and our count is final."] },
        { h: "Changes and availability", p: ["We are always improving Legal Mouse, so features may change. We try to keep the app running but cannot promise it will never be unavailable. We may update these terms; if the change is important we will tell you in the app or by email."] },
        { h: "Ending your account", p: ["You can stop using Legal Mouse at any time and ask us to delete your account. We may suspend or close an account that breaks these terms."] },
        { h: "Limits on our responsibility", p: ["As far as the law allows, Legal Mouse is not responsible for losses that come from relying on study content or AI answers, or from the app being unavailable. Nothing in these terms takes away rights you have under Nigerian law."] },
        { h: "Law", p: ["These terms are governed by the laws of the Federal Republic of Nigeria."] },
      ]}
    />
  );
}
