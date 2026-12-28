import { getAdminSupabase } from "@/lib/supabaseAdmin";

/**
 * "Set my password" for ambassadors whose account was made for them when approved.
 * Works only until they first sign in; after that, the normal sign-in and reset apply.
 * POST only (from /ambassadors/welcome), so email link scanners can't use it up.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const t = String(form?.get("t") || "");
  const back = (e: string) => Response.redirect(new URL(`/ambassadors/welcome?e=${e}`, req.url), 303);
  if (!/^[0-9a-f]{48}$/.test(t)) return back("bad");

  try {
    return await setup(t, req, back);
  } catch (e) {
    console.error("race welcome:", (e as Error).message);
    return back("bad");
  }
}

async function setup(t: string, req: Request, back: (e: string) => Response) {
  const db = getAdminSupabase();
  const { data: app } = await db.from("race_applications").select("user_id, email").eq("welcome_token", t).maybeSingle();
  if (!app?.user_id) return back("bad");
  const { data: u } = await db.auth.admin.getUserById(app.user_id as string);
  if (!u.user) return back("bad");
  if (u.user.last_sign_in_at) return back("used");

  const { data, error } = await db.auth.admin.generateLink({ type: "recovery", email: u.user.email || (app.email as string) });
  const hash = data?.properties?.hashed_token;
  if (error || !hash) {
    console.error("race welcome:", error?.message);
    return back("bad");
  }
  return Response.redirect(new URL(`/auth/callback?token_hash=${hash}&type=recovery&next=/reset-password`, req.url), 303);
}
