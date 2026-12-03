// Matches citations found by the AI against Legal Mouse's own Authorities library.
// A match means "this authority is in our library" (so it exists and the student can open it);
// it does NOT confirm that it supports the point the student uses it for.
import type { SupabaseClient } from "@supabase/supabase-js";

export interface LibraryMatch {
  id: string;
  title: string;
  type: string;
}

const STOP = new Set(["the", "of", "and", "ltd", "limited", "plc", "nig", "nigeria", "co", "inc", "others", "ors", "anor", "another", "re", "ex", "p", "in", "a", "an", "&"]);

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\bvs?\.?\b|\bversus\b/g, " v ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "Abacha v Fawehinmi [2000] FWLR (Pt 4) 533" -> ["abacha", "fawehinmi"] (first significant word of each party). */
function parties(citation: string): [string, string] | null {
  const head = norm(citation.split(/[[(]|\b(1[89]|20)\d{2}\b/)[0]);
  const m = head.split(" v ");
  if (m.length < 2) return null;
  const first = (side: string) => side.split(" ").find((w) => w.length > 1 && !STOP.has(w)) || "";
  const a = first(m[0]);
  const b = first(m.slice(1).join(" v "));
  return a && b ? [a, b] : null;
}

/** Statute name without the year, section or chapter: "Evidence Act, 2011, s 84" -> "evidence act". */
function statuteName(citation: string) {
  return norm(citation.split(/,|\(|\bs\s*\d|\bsection\b|\bcap\b/i)[0]).replace(/\b(1[89]|20)\d{2}\b/g, "").trim();
}

export async function matchAuthorities(admin: SupabaseClient, citations: string[]): Promise<(LibraryMatch | null)[]> {
  if (!citations.length) return [];
  const { data } = await admin.from("authorities").select("id, title, type").limit(10000);
  const lib = (data || []).map((a) => ({ ...(a as LibraryMatch), n: norm(String(a.title || "")) }));
  const cases = lib.filter((a) => a.type === "Case");
  const laws = lib.filter((a) => a.type !== "Case" && a.type !== "Dictionary");

  return citations.map((c) => {
    const p = parties(c);
    if (p) {
      const hit = cases.find((a) => a.n.includes(" v ") && new RegExp(`\\b${p[0]}\\b`).test(a.n) && new RegExp(`\\b${p[1]}\\b`).test(a.n));
      return hit ? { id: hit.id, title: hit.title, type: hit.type } : null;
    }
    const name = statuteName(c);
    if (name.split(" ").length < 2) return null;
    const hit = laws.find((a) => {
      const an = a.n.replace(/\b(1[89]|20)\d{2}\b/g, "").trim();
      return an === name || an.includes(name) || (name.includes(an) && an.split(" ").length >= 2);
    });
    return hit ? { id: hit.id, title: hit.title, type: hit.type } : null;
  });
}
