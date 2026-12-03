// Versioned NALT rules library for the Supervisor compliance check.
//
// "nalt-2022" is drawn from the NALT Uniform Format and Citation Guide for Legal Research Writing in
// Nigeria (NALT Blue Book, reviewed by the Implementation and Monitoring Committee 2021, as printed in
// 2022). Those rules are validated. The 4th edition (2025) text has not been loaded yet, so it stays
// unvalidated and the AI reports exact-format questions under it as "not verified".

export interface NaltRule {
  id: string;
  area: string;
  check: string;
}

export interface NaltEdition {
  id: string;
  title: string;
  validated: boolean;
  note: string;
  rules: NaltRule[];
}

const NALT_2022: NaltRule[] = [
  { id: "basis", area: "Basis of the style", check: "NALT adopts OSCOLA's footnote style adapted to Nigerian sources. Sources are cited in footnotes marked by superscript Arabic numerals in the text, and a bibliography of sources consulted is also required." },
  { id: "punctuation", area: "Minimal punctuation", check: "No full stops after abbreviations: LFN not L.F.N., FWLR, NWLR, Co, Ex p. Case names use 'v' with no full stop, never 'vs' or 'versus'. No full stops in law report abbreviations or the 'Pt' part marker." },
  { id: "cases", area: "Reported cases", check: "Party names in italics (lower case except first letters, 'v' included), then [year] in brackets, volume, law report abbreviation, (Pt part number) and first page, then a pinpoint page after a comma for quotations. E.g. Abacha v Fawehinmi [2000] FWLR (Pt 4) 533; Okoye v Lagos State Govt [1990] 3 NWLR (Pt 136) 115. Where a report has its own style, cite it as the report does, using one bracket style consistently. Abbreviated report names are always used (SCNJ, NSCQR, NWLR, FWLR, WRNLR, LRCN)." },
  { id: "cases_short", area: "Short forms of cases", check: "After the first full citation a short form may be used (e.g. 'Ekeobor's case' or 'Ekeobor') and kept consistent where the case is cited three or more times. Use 'Re' instead of 'In re' or 'In the matter of'; 'Ex p' only as the first word of a case name." },
  { id: "unreported", area: "Unreported cases", check: "Party names in italics, then in one set of brackets: suit number, court and division, and date of decision, e.g. The State v Airwaves Communications Ltd (FHC/J/CRC/10/2015, Federal High Court Jos Judicial Division, 17 June 2016), or marked unreported. With three or more parties, name the first on each side and add 'and others'; individuals by surname only." },
  { id: "electronic", area: "Electronic law reports", check: "Cases reported electronically (e.g. LawPavilion) are cited as shown on the report itself, possibly with the website." },
  { id: "constitution", area: "The Constitution", check: "First reference in full: Constitution of the Federal Republic of Nigeria 1999 (as amended). Afterwards CFRN 1999 (as amended), 'the Constitution' or '1999 Constitution' once defined, used consistently." },
  { id: "statutes", area: "Statutes", check: "Cite by short title with capitals for major words and the year, e.g. Evidence Act, 2011; Child Rights Act, 2003; with the Cap and LFN where codified, or the Act number and year if not. Footnotes cite the instrument in full as codified, e.g. Freedom of Information Act, 2011 (Act No 4). A long title is written in full first, then an acronym or descriptive name introduced at that first use and kept consistently, with the word Act/Law/Rule written in full. Rules of court and practice directions are cited by title and year, e.g. High Court (Civil Procedure) Rules 2016." },
  { id: "provisions", area: "Sections and parts", check: "Provisions are written as in the statute: section 4(1)(a)(i). Abbreviations pt/pts, s/ss, sub-s/sub-ss, para/paras, sch/schs are used only in footnotes, not in the running text." },
  { id: "books", area: "Books", check: "Author's name as it appears (forename or initials first in footnotes, titles such as Prof, Dr, Chief, SAN, Hon Justice dropped), comma, title in italics with major words capitalised, then (edition, publisher year) in brackets, then the pinpoint page with no 'p' or 'pp'. E.g. Bethel Uzoma Ihugba, Introduction to Legal Research Method and Legal Writing (Malthouse Press, 2020) 45. Two authors joined by 'and'; more than three: first author 'and others'. A colon separates title and subtitle even if the book has none. Organisations may be the author; with no author, start with the title." },
  { id: "chapters", area: "Chapters in edited books", check: "Author, 'title of chapter' in single quotation marks, in editor(s) (ed/eds), book title in italics (publisher year) first page, pinpoint. Page numbers stand alone without p or pp." },
  { id: "journals", area: "Journal articles", check: "Author, 'title of article' in single quotation marks with major words capitalised, journal name or abbreviation in italics, [year] or (year), volume (issue), first page or page range, pinpoint. Case, statute and book reviews in journals are cited the same way." },
  { id: "online", area: "Online sources", check: "Cite the hard copy if one exists. Online-only works end with the web address in angle brackets and the date of last access: <http://...> accessed 30 September 2021." },
  { id: "other_secondary", area: "Theses, papers, newspapers, lectures", check: "Projects, dissertations and theses: author, title in italics (LLM Dissertation / PhD thesis, Faculty, University, year). Conference papers: author, 'title' (occasion, place and date) pages. Lecture notes: author, title, then description and date. Newspapers: author, 'title' Newspaper in italics (City, day month year) page; editorials cite 'Editorial' as the author. Inaugural and distinguished lectures: title in italics, then (occasion, place and date)." },
  { id: "multiple", area: "Several sources in one footnote", check: "Separate them with semicolons." },
  { id: "latin", area: "Abolished Latin terms", check: "supra, infra, ante, contra, id, op cit, loc cit, passim and et seq are abolished in NALT style. Only 'ibid' survives, for the immediately preceding footnote with no intervening source; it is not italicised or capitalised. Otherwise cross-refer to the first full citation as '(n 5)'. 'see' and 'cf' may be used." },
  { id: "quotations", area: "Quotations", check: "Quotations of three lines or fewer run in the text in single quotation marks; longer ones are indented on both sides without quotation marks, with a blank line before and after. Quote exactly; mark errors in the original with (sic); use an ellipsis (…) for omissions; a capital in square brackets where a quote starts a sentence; add '(emphasis added)' for your own emphasis. Every quotation or paraphrase carries a footnote, with a pinpoint page for quotations." },
  { id: "bibliography", area: "Bibliography", check: "Alphabetical by author surname, surname first then initials with no comma between them but a comma after the last initial (e.g. Ihugba BU,). Only initials, not full forenames. Page numbers of journal articles are generally omitted. Unattributed works come first, alphabetised by first major word, preceded by a double em-dash. Several works by the same author run oldest first, with the name replaced by a double em-dash after the first. Every source footnoted should appear in the bibliography." },
  { id: "structure", area: "Undergraduate long essay structure", check: "Five chapters, preceded by preliminaries and followed by bibliography and appendices. Chapters One, Two and Five are mandatory in form for everyone. Chapter One, Introduction: Background to the Study, Statement of Problem (with research questions, about 5 to 6), Aim and Objectives, Scope and Limitations, Significance, Research Methodology, Literature Review (undergraduate), Chapter Analysis. Chapter Two: Conceptual Clarifications, Theoretical and Historical Foundation, Literature Review. Chapters Three and Four: the student's main topic, at their discretion under the supervisor's guidance; they are usually the largest. Chapter Five, Conclusion: Summary of Findings, Recommendations, Contributions to Knowledge, Areas for Further Studies, Conclusion." },
  { id: "headings", area: "Headings and numbering", check: "Each chapter title in capitals with no number, centred. Main headings under it in capitals numbered in Arabic numerals (1.1, 1.2); sub-headings 1.1.1 and so on; smaller divisions may use i, ii, iii or a, b, c and are left out of the table of contents. No skipped or duplicated numbers." },
  { id: "abstract", area: "Abstract", check: "One page, one un-paragraphed block in single line spacing, not more than 300 words for an undergraduate long essay, written after the work is complete. It covers background, aim and objectives, methodology, findings and recommendations, and is not a chapter-by-chapter summary." },
  { id: "format", area: "Page format", check: "Times New Roman 12, double spacing, white A4, one side only; footnotes 10 point. Preliminary pages numbered in Roman numerals (title page counted but not numbered, numbering shown from ii), the body from Chapter One onward in Arabic numerals, bottom centre. Minimum margins: top 25mm, bottom 12mm, right 13mm, left 38mm. Length: about 40 to 80 pages for an undergraduate long essay (the guide also mentions 50 to 100); the faculty's own limit prevails." },
];

const CHECK_AREAS: NaltRule[] = NALT_2022.map((r) => ({ ...r }));

export const NALT_RULES: Record<string, NaltEdition> = {
  "3rd-2022": {
    id: "3rd-2022",
    title: "NALT Uniform Format and Citation Guide (Blue Book, as printed in 2022)",
    validated: true,
    note: "Rules loaded from the NALT Uniform Format and Citation Guide for Legal Research Writing in Nigeria, as printed in 2022.",
    rules: NALT_2022,
  },
  "4th-2025": {
    id: "4th-2025",
    title: "NALT Citation Guide, 4th edition (2025)",
    validated: false,
    note: "The 4th-edition text isn't loaded into Legal Mouse yet, so the 2022 rules are used as the baseline and any difference in the 4th edition must be confirmed against the printed guide.",
    rules: CHECK_AREAS,
  },
};

export const DEFAULT_NALT_EDITION = "3rd-2022";

export function naltFor(edition: string): NaltEdition {
  return NALT_RULES[edition] || NALT_RULES[DEFAULT_NALT_EDITION];
}

export function naltPromptBlock(edition: string): string {
  const e = naltFor(edition);
  return [
    `Selected guide: ${e.title}.`,
    e.validated
      ? "The rules below are taken from this guide. Apply them precisely and label each citation issue with the rule area it breaks. Where the faculty's own rules differ, the faculty rule prevails and you should say so."
      : "WARNING: the official text of this edition is NOT loaded. The rules below are from the 2022 printing and serve as the baseline. Flag breaches of them, but where the 4th edition may differ, say so and mark the item 'not verified'. Never claim a specific 4th-edition rule number or wording.",
    ...e.rules.map((r) => `- [${r.area}] ${r.check}`),
    "If the faculty/journal rules describe a journal article or case review rather than an undergraduate long essay, do not apply the long-essay structure, abstract-length and page-format rules above; apply the journal's own rules instead and keep the NALT citation rules.",
  ].join("\n");
}
