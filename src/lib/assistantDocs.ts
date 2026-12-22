/** Documents students attach to an Assistant brief. */
export const DOC_MAX_CHARS = 120_000; // about 20k words per document
export const MAX_DOCS_PER_BRIEF = 3;

export interface BriefDoc {
  name: string;
  /** Page count for PDFs and photos; null for Word and text files. */
  pages: number | null;
  /** The document's text, with [Page N] markers where pages are known. */
  text: string;
  truncated?: boolean;
}

export interface DocSource {
  document: string;
  page: number | null;
}
