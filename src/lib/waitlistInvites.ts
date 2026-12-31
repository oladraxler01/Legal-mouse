import { getAdminSupabase } from "@/lib/supabaseAdmin";

export interface InviteResult {
  success: boolean;
  error?: string;
  invited: number;
  emailed: number;
  /** Links for anyone whose email didn't send, so the admin can share them by hand. */
  links: { email: string; link: string; error?: string }[];
  invitedAt?: string;
}

/** The link in an invite email: the install page, carrying the personal invite and the ambassador's code. */
function inviteLink(siteUrl: string, token: string, refCode?: string | null) {
  const u = new URL(`${siteUrl}/install`);
  u.searchParams.set("invite", token);
  if (refCode) u.searchParams.set("ref", refCode.toUpperCase());
  return u.toString();
}

export async function inviteRows(rows: { id: string; email: string; full_name: string; invite_token: string | null; ref_code?: string | null }[]): Promise<InviteResult> {
  const { randomBytes } = await import("crypto");
  const { sendEmail, SITE_URL } = await import("@/lib/email");
  const { accessInviteEmail } = await import("@/lib/emailTemplates");
  const admin = getAdminSupabase();
  const invitedAt = new Date().toISOString();
  const out: InviteResult = { success: true, invited: 0, emailed: 0, links: [], invitedAt };
  for (const r of rows) {
    const token = r.invite_token || randomBytes(24).toString("hex");
    const { error } = await admin.from("waitlist").update({ invite_token: token, invited_at: invitedAt }).eq("id", r.id);
    if (error) {
      const missing = error.message.includes("invite_token");
      return { ...out, success: false, error: missing ? "Run supabase/migrations/20261205_waitlist_invites.sql in Supabase first." : error.message };
    }
    out.invited++;
    const link = inviteLink(SITE_URL, token, r.ref_code);
    const sent = await sendEmail({ to: r.email, ...accessInviteEmail({ name: r.full_name, link }) });
    if (sent.ok) out.emailed++;
    else out.links.push({ email: r.email, link, error: sent.error });
  }
  return out;
}

