"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { allNoteTags } from "@/lib/noteFolders";
import { EMPLOYMENT_SLUG, courseForNoteTag, courseForVideoTag } from "@/lib/courses";

export type CourseCounts = Record<string, { topics: number; videos: number }>;

/** How many topics and videos each course has (for the course picker). */
export function useCourseCatalog() {
  const [counts, setCounts] = useState<CourseCounts | null>(null);
  useEffect(() => {
    const supabase = createClient();
    Promise.all([
      supabase.from("notes").select("course_tag").in("course_tag", allNoteTags()),
      supabase.from("employment_notes").select("id", { count: "exact", head: true }),
      supabase.from("videos").select("tag"),
    ]).then(([notes, emp, videos]) => {
      const c: CourseCounts = {};
      const add = (slug: string | undefined, k: "topics" | "videos", n = 1) => {
        if (!slug) return;
        (c[slug] ||= { topics: 0, videos: 0 })[k] += n;
      };
      (notes.data || []).forEach((r: { course_tag: string }) => add(courseForNoteTag(r.course_tag), "topics"));
      add(EMPLOYMENT_SLUG, "topics", emp.count || 0);
      (videos.data || []).forEach((r: { tag: string | null }) => add(courseForVideoTag(r.tag), "videos"));
      setCounts(c);
    });
  }, []);
  return counts;
}

export function countLabel(n?: { topics: number; videos: number }) {
  if (!n) return "";
  const parts = [];
  if (n.topics) parts.push(`${n.topics} ${n.topics === 1 ? "topic" : "topics"}`);
  if (n.videos) parts.push(`${n.videos} ${n.videos === 1 ? "video" : "videos"}`);
  return parts.join(" · ");
}
