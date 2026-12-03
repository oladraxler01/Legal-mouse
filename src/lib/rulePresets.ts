// Ready-made faculty / journal rule sets a student can drop into "Faculty / university rules".
// Each is taken from a published source and says where it came from.

export interface RulePreset {
  id: string;
  label: string;
  source: string;
  nalt_edition?: string;
  text: string;
}

export const RULE_PRESETS: RulePreset[] = [
  {
    id: "nalt-long-essay",
    label: "NALT undergraduate long essay (standard format)",
    source: "NALT Uniform Format and Citation Guide, as printed in 2022",
    nalt_edition: "3rd-2022",
    text: [
      "Source: NALT Uniform Format and Citation Guide (as printed in 2022), undergraduate long essay.",
      "- Five chapters, preceded by preliminaries and followed by bibliography and appendices (if any).",
      "- Chapter One (Introduction), Chapter Two (Conceptual, Theoretical Frameworks and Literature Review) and Chapter Five (Conclusion) follow the NALT structure; Chapters Three and Four are on the main topic.",
      "- Length: 40 to 80 pages (the guide also mentions 50 to 100).",
      "- Times New Roman 12, double spacing, A4, one side only; footnotes 10 point.",
      "- Abstract: one page, one un-paragraphed block, single spacing, not more than 300 words.",
      "- Preliminary pages in Roman numerals, body in Arabic numerals, numbers at the bottom centre.",
      "- Margins at least: top 25mm, bottom 12mm, right 13mm, left 38mm.",
      "- Footnote citations in NALT style, plus a bibliography of sources consulted.",
    ].join("\n"),
  },
  {
    id: "abu-law-journal",
    label: "ABU Law Journal article (Ahmadu Bello University)",
    source: "ABU Law Journal author guidelines",
    nalt_edition: "4th-2025",
    text: [
      "Source: ABU Law Journal (Faculty of Law, Ahmadu Bello University, Zaria) author guidelines.",
      "- Types: original research paper or review article (max 20 pages, including tables, figures and references); statute or case law review (especially Supreme Court decisions and recent Nigerian legislation).",
      "- Word count: articles max 8,000 words; case or statute reviews max 4,000 words.",
      "- Numbered lines, wide margins, double line spacing throughout (including abstract, footnotes and references); every page numbered.",
      "- Order: title page (title, authors, affiliations, corresponding author's contact), abstract (max 250 words), 4 to 6 keywords, introduction (background and objectives), discussion, conclusion (findings and recommendations).",
      "- Sub-heads numbered in decimal format: 1.1, 1.1.1, 1.2, 1.2.1.",
      "- References strictly in the NALT Citation Guide (4th edition, 2025). Footnotes only; endnotes are NOT acceptable.",
      "- Footnotes, symbols and references must be accurate and complete.",
      "- Must be original and not published or submitted elsewhere; screened for plagiarism, then double-blind peer review.",
    ].join("\n"),
  },
];
