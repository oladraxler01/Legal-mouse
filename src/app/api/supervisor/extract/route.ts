import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { MAX_SUBMISSION_CHARS } from "@/lib/supervisor";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 15 * 1024 * 1024;

/** Turns an uploaded chapter (.docx, .pdf or .txt) into plain text with paragraph breaks. */
export async function POST(req: Request) {
  if (!(await getSessionUser())) return unauthorizedResponse();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file uploaded." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "That file is larger than 15 MB." }, { status: 413 });

  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  try {
    let text = "";
    if (name.endsWith(".docx")) {
      const mammoth = await import("mammoth");
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    } else if (name.endsWith(".pdf")) {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      const { text: pages } = await extractText(pdf, { mergePages: false });
      text = (pages as string[]).join("\n\n");
    } else if (name.endsWith(".txt") || name.endsWith(".md")) {
      text = buf.toString("utf8");
    } else {
      return Response.json({ error: "Upload a Word (.docx), PDF or text file. Old .doc files: save as .docx first." }, { status: 415 });
    }
    text = text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    if (!text) return Response.json({ error: "No text found in that file. If it's a scanned PDF, upload the Word version instead." }, { status: 422 });
    const truncated = text.length > MAX_SUBMISSION_CHARS;
    return Response.json({ text: text.slice(0, MAX_SUBMISSION_CHARS), truncated, words: text.split(/\s+/).length });
  } catch (err) {
    console.error("Extract failed:", err);
    return Response.json({ error: "Couldn't read that file. Try saving it again as .docx or paste the text instead." }, { status: 422 });
  }
}
