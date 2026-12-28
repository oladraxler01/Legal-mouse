"use client";

/**
 * My Downloads: library files saved inside the app (IndexedDB on this device), not in the phone's files.
 * They open with no internet and are only shown to the account that saved them.
 */

export type OfflineKind = "note" | "case" | "statute" | "dictionary";

export interface OfflineMeta {
  title: string;
  kind: OfflineKind;
  /** e.g. "Criminal Law · Topic 2" */
  detail?: string;
}

export interface OfflineFile extends OfflineMeta {
  key: string; // owner + original file address
  url: string;
  owner: string;
  type: string;
  size: number;
  savedAt: number;
}

interface Stored extends OfflineFile {
  blob: Blob;
}

const DB = "lm-offline";
const STORE = "files";
export const OFFLINE_EVENT = "lm-offline-change";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore(STORE, { keyPath: "key" });
      s.createIndex("owner", "owner");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error || req.error);
    };
  });
}

const keyOf = (owner: string, url: string) => `${owner}|${url.split("?")[0]}`;
const changed = () => window.dispatchEvent(new Event(OFFLINE_EVENT));

/** The signed-in account on this device (read locally, so it works offline). */
export async function currentOwner(): Promise<string | null> {
  const { createClient } = await import("@/lib/supabase");
  const { data } = await createClient().auth.getSession();
  return data.session?.user.id ?? null;
}

export async function listOffline(owner: string): Promise<OfflineFile[]> {
  const rows = await run<Stored[]>("readonly", (s) => s.index("owner").getAll(owner));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return rows.map(({ blob, ...meta }) => meta).sort((a, b) => b.savedAt - a.savedAt);
}

export async function isSavedOffline(owner: string, url: string) {
  return !!(await run<IDBValidKey | undefined>("readonly", (s) => s.getKey(keyOf(owner, url))));
}

export async function getOfflineBlob(key: string): Promise<Blob | null> {
  const row = await run<Stored | undefined>("readonly", (s) => s.get(key));
  return row?.blob ?? null;
}

export async function putOffline(owner: string, url: string, meta: OfflineMeta, blob: Blob) {
  const row: Stored = { ...meta, key: keyOf(owner, url), url: url.split("?")[0], owner, type: blob.type, size: blob.size, savedAt: Date.now(), blob };
  await run("readwrite", (s) => s.put(row));
  // Ask the browser not to clear saved files when the phone runs low on space.
  void navigator.storage?.persist?.().catch(() => {});
  changed();
}

export async function removeOffline(key: string) {
  await run("readwrite", (s) => s.delete(key));
  changed();
}

export function fileKindOf(url: string, type = ""): "pdf" | "docx" | "other" {
  const u = url.split("?")[0].toLowerCase();
  if (type.includes("pdf") || u.endsWith(".pdf")) return "pdf";
  if (type.includes("wordprocessingml") || u.endsWith(".docx")) return "docx";
  return "other";
}

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/* A small "Saved to My Downloads" message, shown by SavedToast. */
export const TOAST_EVENT = "lm-toast";
export function showToast(text: string, link?: { href: string; label: string }) {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { text, link } }));
}
