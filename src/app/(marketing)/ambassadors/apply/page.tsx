import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import ApplyForm from "./ApplyForm";

export const metadata: Metadata = pageMeta(
  "Apply to be a Campus Ambassador · Legal Mouse",
  "Apply to be the Legal Mouse Campus Ambassador for your law school. No account needed.",
  "/ambassadors/apply",
);

export default function ApplyPage() {
  return <ApplyForm />;
}
