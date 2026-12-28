/* The 27 Legal Mouse courses. Students pick 5 a session; each extra course is paid for.
 * A course's notes are its Summary Notes folder (Employment Law uses its own notes table),
 * and its videos are the Video Vault videos whose subject (tag) matches. */
import { NOTE_FOLDERS, folderForTag } from "@/lib/noteFolders";

export const FREE_COURSES = 5;
/** Topics 1 to FREE_TOPICS of each course are free; the rest need Pro. */
export const FREE_TOPICS = 5;
export const EMPLOYMENT_SLUG = "employment-law";

export interface Course {
  slug: string;
  name: string;
  /** Video Vault subjects (videos.tag) that belong to this course. */
  videoTags: string[];
}

const VIDEO_TAGS: Record<string, string[]> = {
  "criminal-law": ["Criminal Law"],
  "law-of-torts": ["Tort Law", "Law of Torts"],
  "contract-law": ["Contract Law", "Law of Contract"],
  "constitutional-law": ["Constitutional Law"],
  "company-law": ["Company Law"],
  "public-and-international-law": ["International Law", "Public and International Law"],
};

export const COURSES: Course[] = [
  ...NOTE_FOLDERS.map((f) => ({ slug: f.slug, name: f.label || f.name, videoTags: VIDEO_TAGS[f.slug] || [f.label || f.name, f.name] })),
  { slug: EMPLOYMENT_SLUG, name: "Employment Law", videoTags: ["Employment Law"] },
].sort((a, b) => a.name.localeCompare(b.name));

export const COURSE_SLUGS = new Set(COURSES.map((c) => c.slug));
export const courseBySlug = (slug: string) => COURSES.find((c) => c.slug === slug);

/** The course a Summary Note belongs to, from its course_tag. */
export const courseForNoteTag = (tag: string | null | undefined) => folderForTag(tag)?.slug;

/** The course a Video Vault video belongs to, from its subject. */
export function courseForVideoTag(tag: string | null | undefined): string | undefined {
  if (!tag) return undefined;
  const t = tag.trim().toLowerCase();
  return COURSES.find((c) => c.videoTags.some((v) => v.toLowerCase() === t))?.slug;
}
