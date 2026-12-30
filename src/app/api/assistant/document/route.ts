import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { parseStorageUrl } from "@/lib/storageFiles";
import { noteAccess } from "@/lib/courseAccess";
// Reads a document for the Assistant: a PDF, Word or text file, a photo of a page,
// or one of the Summary Notes. Returns its text with [Page N] markers so answers can cite pages.
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import { getServerSupabase, getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { DOC_MAX_CHARS } from "@/lib/assistantDocs";
import { limitResponse, refundQuota, spendQuota } from "@/lib/pro";
import { claudeTranscribe, tryClaude } from "@/lib/claude";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 15 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

type Result = { name: string; pages: number | null; text: string; truncated: boolean };

function geminiKeys() {
  return [
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_BACKUP,
    process.env.GEMINI_API_KEY_EMERGENCY,
  ].filter((k): k is string => !!k);
}

/** Scanned PDFs and photos: the AI reads the picture and types out the text. */
const TRANSCRIBE =
  "Type out all the text in this document exactly as written, in reading order. " +
  "Start each page with a line '[Page N]'. A single photo is page 1. " +
  "Do not summarise, explain or add anything. If there is no readable text, reply with nothing.";

async function transcribe(data: Uint8Array, mediaType: string): Promise<string> {
  const viaClaude = await tryClaude("transcribe", () => claudeTranscribe(data, mediaType, TRANSCRIBE));
  if (viaClaude) return viaClaude;
  for (const apiKey of geminiKeys()) {
    try {
      const google = createGoogleGenerativeAI({ apiKey });
      const { text } = await generateText({
        model: google(process.env.GEMINI_ASSISTANT_MODEL || "gemini-2.5-flash"),
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text:
                  "Type out all the text in this document exactly as written, in reading order. " +
                  "Start each page with a line '[Page N]'. A single photo is page 1. " +
                  "Do not summarise, explain or add anything. If there is no readable text, reply with nothing.",
              },
              { type: "file", data, mediaType },
            ],
          },
        ],
        temperature: 0,
      });
      return text;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("Document transcription failed:", msg);
      if (msg.includes("429") || msg.toLowerCase().includes("quota")) continue;
      break;
    }
  }
  return "";
}

function tidy(text: string) {
  return text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function readPdf(buf: Buffer) {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text: pages, totalPages } = await extractText(pdf, { mergePages: false });
  const list = pages as string[];
  const real = list.join("").replace(/\s/g, "").length;
  if (real >= 10 * Math.max(1, totalPages)) {
    return { pages: totalPages, text: list.map((t, i) => `[Page ${i + 1}]\n${t.trim()}`).join("\n\n") };
  }
  // Little or no text: a scanned PDF.
  return { pages: totalPages, text: await transcribe(new Uint8Array(buf), "application/pdf") };
}

async function readFile(file: File): Promise<Omit<Result, "truncated"> | { error: string; status: number }> {
  if (file.size > MAX_BYTES) return { error: "That file is larger than 15 MB.", status: 413 };
  const name = file.name || "Document";
  const lower = name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());

  if (lower.endsWith(".pdf") || type === "application/pdf") return { name, ...(await readPdf(buf)) };
  if (lower.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return { name, pages: null, text: (await mammoth.extractRawText({ buffer: buf })).value };
  }
  if (lower.endsWith(".txt") || lower.endsWith(".md") || type.startsWith("text/")) return { name, pages: null, text: buf.toString("utf8") };
  if (IMAGE_TYPES.includes(type) || /\.(jpe?g|png|webp|heic|heif)$/.test(lower)) {
    return { name, pages: 1, text: await transcribe(new Uint8Array(buf), type || "image/jpeg") };
  }
  if (lower.endsWith(".doc")) return { error: "Old .doc files can't be read. Save it as .docx or PDF first.", status: 415 };
  return { error: "Add a PDF, Word (.docx), text file or a photo of a page.", status: 415 };
}

/** A Summary Note: its written text, or else its PDF from our own storage. */
async function readNote(id: string): Promise<Omit<Result, "truncated"> | { error: string; status: number }> {
  const supabase = await getServerSupabase();
  const { data } = await supabase.from("notes").select("title, summary, core_content, file_url").eq("id", id).maybeSingle();
  if (!data) return { error: "That note wasn't found.", status: 404 };
  const name = data.title || "Summary note";
  // Same rule as opening it: the student's courses only, topics after 5 on Pro.
  const user = await getSessionUser();
  if (user && data.file_url) {
    const access = await noteAccess(user.id, data.file_url);
    if (!access.ok) return { error: access.reason === "pro" ? "That topic is on Pro. Go Pro to use it with the Assistant." : "That note is in a course you haven't added.", status: 403 };
  }
  // The file is private: read it straight from our storage with the server key.
  const file = parseStorageUrl(data.file_url);
  if (file) {
    try {
      const { data: blob } = await getAdminSupabase().storage.from(file.bucket).download(file.path);
      if (blob) {
        const buf = Buffer.from(await blob.arrayBuffer());
        const path = file.path.toLowerCase();
        if (buf.length <= MAX_BYTES && (path.endsWith(".pdf") || blob.type.includes("pdf"))) {
          const pdf = await readPdf(buf);
          if (pdf.text.trim()) return { name, ...pdf };
        } else if (path.endsWith(".docx") || blob.type.includes("wordprocessingml")) {
          // Word notes: most Summary Notes are .docx.
          const mammoth = await import("mammoth");
          const text = tidy((await mammoth.extractRawText({ buffer: buf })).value);
          if (text) return { name, pages: null, text };
        } else if (path.endsWith(".txt") || path.endsWith(".md")) {
          const text = tidy(buf.toString("utf8"));
          if (text) return { name, pages: null, text };
        }
      }
    } catch (err) {
      console.error("Couldn't read note file:", err);
    }
  }
  const text = [data.summary, data.core_content].filter(Boolean).join("\n\n");
  if (!text.trim()) return { error: "That note has no text the AI can read yet.", status: 422 };
  return { name, pages: null, text };
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const charge = async () => {
    const q = await spendQuota(user.id, "documents");
    return q.ok ? null : limitResponse("documents", q);
  };
  try {
    let out: Omit<Result, "truncated"> | { error: string; status: number };
    if ((req.headers.get("content-type") || "").includes("application/json")) {
      const body = await req.json().catch(() => null);
      const noteId = typeof body?.noteId === "string" ? body.noteId : "";
      if (!/^[0-9a-f-]{36}$/i.test(noteId)) return Response.json({ error: "Pick a note." }, { status: 400 });
      const blocked = await charge();
      if (blocked) return blocked;
      out = await readNote(noteId);
    } else {
      const form = await req.formData().catch(() => null);
      const file = form?.get("file");
      if (!(file instanceof File)) return Response.json({ error: "No file uploaded." }, { status: 400 });
      if (file.size > MAX_BYTES) return Response.json({ error: "That file is larger than 15 MB." }, { status: 413 });
      const blocked = await charge();
      if (blocked) return blocked;
      out = await readFile(file);
    }
    if ("error" in out) {
      await refundQuota(user.id, "documents");
      return Response.json({ error: out.error }, { status: out.status });
    }
    const text = tidy(out.text);
    if (!text.replace(/\[Page \d+\]/g, "").trim()) {
      await refundQuota(user.id, "documents");
      return Response.json({ error: "No readable text found in that document. Try a clearer photo or the Word version." }, { status: 422 });
    }
    return Response.json({ name: out.name.slice(0, 120), pages: out.pages, text: text.slice(0, DOC_MAX_CHARS), truncated: text.length > DOC_MAX_CHARS });
  } catch (err) {
    console.error("Assistant document failed:", err);
    await refundQuota(user.id, "documents");
    return Response.json({ error: "Couldn't read that document. Try saving it again as PDF or .docx." }, { status: 422 });
  }
}
