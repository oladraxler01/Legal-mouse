import { createClient } from "@/lib/supabase";
import type { BriefDoc, DocSource } from "@/lib/assistantDocs";

export interface BriefMessage {
  id: string;
  /** "document" = a file the student attached; its contents are in `doc`. */
  role: "user" | "assistant" | "document";
  text: string;
  recalled?: string;
  doc?: BriefDoc;
  /** Pages of attached documents the answer was taken from. */
  sources?: DocSource[];
}

export interface Brief {
  id: string;
  title: string;
  folder_id: string | null;
  messages: BriefMessage[];
  updated_at: string;
}

export interface CaseFile {
  id: string;
  name: string;
}

/**
 * Saves assistant chats ("briefs") and folders ("case files").
 * Uses Supabase when the 20261222 database step has been run; until then, this device only.
 */
const LOCAL_KEY = "legalmouse_docket_v1";
let mode: "cloud" | "local" | null = null;

type LocalData = { briefs: Brief[]; files: CaseFile[] };
function readLocal(): LocalData {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) return JSON.parse(raw) as LocalData;
  } catch {}
  return { briefs: [], files: [] };
}
function writeLocal(d: LocalData) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(d));
  } catch {}
}

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

export async function loadDocket(): Promise<LocalData & { mode: "cloud" | "local" }> {
  const supabase = createClient();
  const [chats, folders] = await Promise.all([
    supabase.from("assistant_chats").select("id, title, folder_id, messages, updated_at").order("updated_at", { ascending: false }).limit(200),
    supabase.from("assistant_folders").select("id, name").order("created_at"),
  ]);
  if (chats.error || folders.error) {
    mode = "local";
    return { ...readLocal(), mode };
  }
  mode = "cloud";
  return { briefs: (chats.data as Brief[]) || [], files: (folders.data as CaseFile[]) || [], mode };
}

export async function saveBrief(b: Brief) {
  if (mode === "cloud") {
    const { error } = await createClient()
      .from("assistant_chats")
      .upsert({ id: b.id, title: b.title, folder_id: b.folder_id, messages: b.messages, updated_at: b.updated_at });
    if (!error) return;
    console.error("Couldn't save brief:", error.message);
  }
  const d = readLocal();
  writeLocal({ ...d, briefs: [b, ...d.briefs.filter((x) => x.id !== b.id)] });
}

export async function deleteBrief(id: string) {
  if (mode === "cloud") await createClient().from("assistant_chats").delete().eq("id", id);
  const d = readLocal();
  writeLocal({ ...d, briefs: d.briefs.filter((x) => x.id !== id) });
}

export async function moveBrief(id: string, folderId: string | null) {
  if (mode === "cloud") {
    await createClient().from("assistant_chats").update({ folder_id: folderId }).eq("id", id);
    return;
  }
  const d = readLocal();
  writeLocal({ ...d, briefs: d.briefs.map((x) => (x.id === id ? { ...x, folder_id: folderId } : x)) });
}

export async function createCaseFile(name: string): Promise<CaseFile> {
  const file = { id: newId(), name: name.trim().slice(0, 60) };
  if (mode === "cloud") {
    const { error } = await createClient().from("assistant_folders").insert(file);
    if (error) throw new Error(error.message);
    return file;
  }
  const d = readLocal();
  writeLocal({ ...d, files: [...d.files, file] });
  return file;
}

export async function renameCaseFile(id: string, name: string) {
  if (mode === "cloud") {
    await createClient().from("assistant_folders").update({ name: name.trim().slice(0, 60) }).eq("id", id);
    return;
  }
  const d = readLocal();
  writeLocal({ ...d, files: d.files.map((f) => (f.id === id ? { ...f, name } : f)) });
}

/** Deleting a case file keeps its briefs; they go back to the Docket. */
export async function deleteCaseFile(id: string) {
  if (mode === "cloud") {
    await createClient().from("assistant_folders").delete().eq("id", id);
    return;
  }
  const d = readLocal();
  writeLocal({
    files: d.files.filter((f) => f.id !== id),
    briefs: d.briefs.map((b) => (b.folder_id === id ? { ...b, folder_id: null } : b)),
  });
}

/** Short extracts of other briefs, sent so LegalMouse can pick up earlier conversations. */
export function memoryFrom(briefs: Brief[], currentId: string) {
  return briefs
    .filter((b) => b.id !== currentId && b.messages.length >= 2)
    .slice(0, 8)
    .map((b) => {
      const lastUser = [...b.messages].reverse().find((m) => m.role === "user")?.text || "";
      const lastReply = [...b.messages].reverse().find((m) => m.role === "assistant")?.text || "";
      return { title: b.title, extract: `Student asked: ${lastUser.slice(0, 220)} | LegalMouse said: ${lastReply.slice(0, 340)}` };
    });
}
