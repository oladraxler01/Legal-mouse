/** Library files live in these private storage folders. */
export const LIBRARY_BUCKETS = ["contributions"] as const;

/**
 * Turns a stored file link (public or signed) into its storage folder and path.
 * Only links to our own Supabase project are accepted.
 */
export function parseStorageUrl(raw: string | null | undefined): { bucket: string; path: string } | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : null;
    if (base && u.host !== base) return null;
    const m = u.pathname.match(/^\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/);
    if (!m) return null;
    const bucket = m[1];
    if (!(LIBRARY_BUCKETS as readonly string[]).includes(bucket)) return null;
    const path = decodeURIComponent(m[2]);
    if (path.includes("..")) return null;
    return { bucket, path };
  } catch {
    return null;
  }
}
