import { getServerSupabase, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { limitResponse, spendQuota } from "@/lib/pro";
import { parseStorageUrl } from "@/lib/storageFiles";
import { lockedResponse, noteAccess } from "@/lib/courseAccess";

/**
 * Opens a library file (notes, cases, statutes, templates) for a signed-in student.
 * The files are private: this hands back a link that works for a few minutes only.
 *  - mode "view":     opening it in the app (fair-use daily cap)
 *  - mode "download": saving it (free: 5 different files a week; Pro: no limit)
 * The same file counts once per period, so re-opening it is free.
 */
export async function POST(req: Request) {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorizedResponse();

  const body = (await req.json().catch(() => ({}))) as { url?: string; mode?: string };
  const mode = body.mode === "download" ? "download" : "view";
  const file = parseStorageUrl(body.url);
  // Not one of our stored files (e.g. an outside link): nothing to protect.
  if (!file) return Response.json({ url: body.url ?? null });

  // Summary Notes: only the student's courses, and topics after the first 5 need Pro.
  const access = await noteAccess(user.id, body.url as string);
  if (!access.ok) return lockedResponse(access);

  const feature = mode === "download" ? "downloads" : "reads";
  const q = await spendQuota(user.id, feature, { key: `${file.bucket}/${file.path}` });
  if (!q.ok) return limitResponse(feature, q);
  // A download also counts as opening it.
  if (mode === "download") await spendQuota(user.id, "reads", { key: `${file.bucket}/${file.path}` });

  const name = decodeURIComponent(file.path.split("/").pop() || "document");
  const { data, error } = await getAdminSupabase()
    .storage.from(file.bucket)
    .createSignedUrl(file.path, mode === "download" ? 120 : 900, mode === "download" ? { download: name } : undefined);
  if (error || !data?.signedUrl) return Response.json({ error: "Couldn't open this file. Please try again." }, { status: 500 });
  return Response.json({ url: data.signedUrl, used: q.used ?? null, limit: q.limit ?? null, pro: q.pro });
}
