import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import LegalPage from "@/components/site/LegalPage";

export const metadata: Metadata = pageMeta("Privacy Policy · Legal Mouse", "What information Legal Mouse collects, why, and your choices.", "/privacy");

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="1 January 2027"
      intro="This policy explains what information Legal Mouse collects, why we use it, who helps us process it, and the choices you have. We follow the Nigeria Data Protection Act 2023."
      sections={[
        { h: "What we collect", p: [[
          "Account details: your name, email, phone number if you give it, school, level and the courses you pick.",
          "Waitlist details: what you told us when you joined the waitlist, and the ambassador code you used, if any.",
          "What you do in the app: notes you save, questions you ask the AI, practice scores, posts, projects and files you upload.",
          "Voice: when you use voice features such as the AI judge or live mock trials, your voice is processed so the feature can work.",
          "Payments: Paystack handles your card or bank details. We receive only the payment result, not your card number.",
        ]] },
        { h: "Why we use it", p: [[
          "To run your account and give you the features and courses you chose.",
          "To answer your AI questions and review your work.",
          "To send you important emails, such as your invite or account messages.",
          "To count Campus Race referrals for the ambassador who invited you.",
          "To keep the app safe and fix problems.",
        ]] },
        { h: "Who helps us", p: ["We use trusted service providers to run Legal Mouse: Supabase (accounts and storage), Vercel (hosting), Google Gemini and Anthropic Claude (AI features), LiveKit (live audio), Paystack (payments) and an email provider. They process your information only to provide their service to us. Some of them store data outside Nigeria, with safeguards in place."] },
        { h: "What others can see", p: ["Other students can see what you choose to share, such as your Community profile name, posts and your seat in a mock trial. Your email and phone number are not shown to other students. If you submit a project, your supervisor can see it. We do not sell your personal information."] },
        { h: "How long we keep it", p: ["We keep your information while your account is active. If you ask us to delete your account, we delete or anonymise your personal information, except where the law requires us to keep it (for example payment records)."] },
        { h: "Your rights", p: ["You can ask to see, correct or delete your information, or object to how we use it. Contact us and we will respond within a reasonable time. You can also complain to the Nigeria Data Protection Commission."] },
        { h: "Security", p: ["We use secure connections and access controls to protect your information. No system is perfectly secure, so please keep your password private."] },
        { h: "Changes", p: ["We may update this policy. If the change is important we will tell you in the app or by email."] },
      ]}
    />
  );
}
