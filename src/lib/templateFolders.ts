/** The folders on the Templates page. A template's folder is stored in notes.course_tag. */
export const TEMPLATE_FOLDERS = ["Filing", "Contracts", "Ethics"] as const;
export type TemplateFolder = (typeof TEMPLATE_FOLDERS)[number];

export const TEMPLATE_FOLDER_HINTS: Record<TemplateFolder, string> = {
  Filing: "Court processes and forms: applications, lists, witness statements",
  Contracts: "Agreements and contract samples",
  Ethics: "Professional ethics, advocacy and motivational reading",
};
