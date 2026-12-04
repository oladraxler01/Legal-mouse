import type { Metadata } from "next";
import WaitlistPage from "@/components/waitlist/WaitlistPage";

export const metadata: Metadata = {
  title: "Join the waitlist · Legal Mouse",
  description:
    "Legal Mouse is the all-in-one study platform for Nigerian law students: AI project supervision, live mock trials, moot court coaching, summary notes and authorities. Join the waitlist for early access.",
};

export default function Page() {
  return <WaitlistPage />;
}
