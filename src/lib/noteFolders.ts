/* Summary Notes folders.
 *
 * Notes live in the `notes` table alongside templates. A note belongs to a folder when its
 * course_tag is "Summary Notes: <folder name>" (set by the admin uploader), or one of the
 * folder's older tags (e.g. "Legal Methods" from before folders existed).
 * Anything else in the `notes` table is a template.
 */

export const NOTE_TAG_PREFIX = "Summary Notes: ";

export interface NoteFolder {
  slug: string;
  name: string;
  /** What students see, when it differs from the stored name. */
  label?: string;
  /** Older course_tag values that also belong in this folder. */
  legacyTags?: string[];
}

export const NOTE_FOLDERS: NoteFolder[] = [
  { slug: "legal-method", name: "Legal Method", label: "Nigerian Legal Method", legacyTags: ["Legal Methods", "Legal Method"] },
  { slug: "logic", name: "Logic", label: "Logic and Philosophy" },
  { slug: "legal-writing", name: "Legal Writing", label: "Nigerian Legal Writing" },
  { slug: "contract-law", name: "Contract Law", label: "Law of Contract" },
  { slug: "constitutional-law", name: "Constitutional Law" },
  { slug: "nigerian-legal-system", name: "Nigerian Legal System" },
  { slug: "property-law", name: "Property Law" },
  { slug: "commercial-law", name: "Commercial Law" },
  { slug: "medical-law", name: "Medical Law" },
  { slug: "ict-law", name: "Information and Communication Technology Law" },
  { slug: "criminal-law", name: "Criminal Law" },
  { slug: "law-of-torts", name: "Law of Torts" },
  { slug: "evidence-and-procedures", name: "Law of Evidence and Procedures" },
  { slug: "equity-and-trust", name: "Equity and Trust" },
  { slug: "public-and-international-law", name: "Public and International Law" },
  { slug: "adr", name: "Alternative Dispute Resolution" },
  { slug: "environmental-law", name: "Environmental Law" },
  { slug: "clinical-legal-education", name: "Clinical Legal Education" },
  { slug: "taxation-law", name: "Law of Taxation" },
  { slug: "company-law", name: "Company Law" },
  { slug: "oil-and-gas-law", name: "Oil and Gas Law" },
  { slug: "jurisprudence", name: "Jurisprudence" },
  { slug: "canon-law", name: "Canon Law" },
  { slug: "law-and-the-church", name: "Law and the Church" },
  { slug: "family-law", name: "Family Law" },
  { slug: "islamic-law", name: "Islamic Law" },
];

/** The course_tag the uploader saves for a note in this folder. */
export function folderTag(folder: NoteFolder) {
  return `${NOTE_TAG_PREFIX}${folder.name}`;
}

/** Every course_tag that counts as a Summary Note. */
export function allNoteTags(): string[] {
  return NOTE_FOLDERS.flatMap((f) => [folderTag(f), ...(f.legacyTags || [])]);
}

/** The folder a course_tag belongs to, if it is a note. */
export function folderForTag(tag: string | null | undefined): NoteFolder | undefined {
  if (!tag) return undefined;
  const t = tag.trim().toLowerCase();
  return NOTE_FOLDERS.find(
    (f) => folderTag(f).toLowerCase() === t || (f.legacyTags || []).some((l) => l.toLowerCase() === t)
  );
}

export function isNoteTag(tag: string | null | undefined) {
  return !!folderForTag(tag);
}
