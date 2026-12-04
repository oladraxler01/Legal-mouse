// Checks a personal invite link from the "Your access is ready" email, for the register page.
import { getAdminSupabase } from "@/lib/supabaseAdmin";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return Response.json({ valid: false }, { status: 400 });
  const { data } = await getAdminSupabase()
    .from("waitlist")
    .select("email, full_name, invited_at")
    .eq("invite_token", token)
    .maybeSingle();
  if (!data?.invited_at) return Response.json({ valid: false }, { status: 404 });
  return Response.json({ valid: true, email: data.email, full_name: data.full_name });
}
