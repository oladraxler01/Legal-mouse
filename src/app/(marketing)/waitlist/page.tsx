import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import WaitlistPage from "@/components/waitlist/WaitlistPage";

export const metadata: Metadata = pageMeta(
  "Join the waitlist · Legal Mouse",
  "Legal Mouse is the all-in-one study app for Nigerian law students: AI project supervision, live mock trials, moot court coaching, summary notes and authorities. Join the waitlist for early access.",
  "/waitlist",
);

export default function Page() {
  return <WaitlistPage />;
}
