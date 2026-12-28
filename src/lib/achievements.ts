import { Award, Flame, Scale, Star, type LucideIcon } from "lucide-react";

export type AchievementStats = { contributions: number; answers_given: number; longest_streak: number; cases_reviewed: number };

/** The four achievements, shared by the profile page and public profiles. */
export function achievementsFor(p: AchievementStats): { id: string; label: string; icon: LucideIcon; active: boolean; value: string }[] {
  return [
    { id: "v", label: "Contributor", icon: Award, active: p.contributions > 0, value: p.contributions > 0 ? `${p.contributions} shared` : "Share a note" },
    { id: "a", label: "Top Answerer", icon: Star, active: p.answers_given >= 5, value: p.answers_given >= 5 ? `${p.answers_given} answers` : `${p.answers_given} / 5 answers` },
    { id: "s", label: "7-Day Streak", icon: Flame, active: p.longest_streak >= 7, value: p.longest_streak >= 7 ? "Earned" : `Best ${p.longest_streak} / 7 days` },
    { id: "m", label: "Case Master", icon: Scale, active: p.cases_reviewed >= 10, value: p.cases_reviewed >= 10 ? "Earned" : `${p.cases_reviewed} / 10 cases` },
  ];
}
