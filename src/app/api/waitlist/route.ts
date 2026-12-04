import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { sendEmail } from "@/lib/email";
import { waitlistConfirmationEmail } from "@/lib/emailTemplates";

export const runtime = "nodejs";

const ROLES = ["student", "lecturer", "lawyer", "other"];
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** How many people have joined, for the "join N students" line. No personal data. */
export async function GET() {
  const { count } = await getAdminSupabase().from("waitlist").select("id", { count: "exact", head: true });
  return Response.json({ count: count ?? 0 }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}

/** Public waitlist sign-up. Saves via the service role; duplicates are recognised by email. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  // Honeypot: real people never fill this hidden field.
  if (clean(b.website, 200)) return Response.json({ ok: true, position: null });

  const full_name = clean(b.full_name, 120);
  const email = clean(b.email, 200).toLowerCase();
  if (full_name.length < 2) return Response.json({ error: "Please enter your name." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  const role = ROLES.includes(b.role) ? b.role : "other";
  const interests = Array.isArray(b.interests) ? b.interests.filter((x: unknown) => typeof x === "string").slice(0, 10).map((x: string) => x.slice(0, 60)) : [];

  const admin = getAdminSupabase();
  const { data: existing } = await admin.from("waitlist").select("id, created_at").eq("email", email).maybeSingle();
  if (existing) {
    const { count } = await admin.from("waitlist").select("id", { count: "exact", head: true }).lte("created_at", existing.created_at);
    return Response.json({ ok: true, already: true, position: count ?? null });
  }

  const { error } = await admin.from("waitlist").insert({
    full_name,
    email,
    phone: clean(b.phone, 30) || null,
    role,
    institution: clean(b.institution, 160) || null,
    level: clean(b.level, 60) || null,
    interests,
    heard_from: clean(b.heard_from, 80) || null,
    note: clean(b.note, 1000) || null,
    source: clean(b.source, 80) || "waitlist page",
  });
  if (error) {
    if (error.code === "23505") return Response.json({ ok: true, already: true, position: null });
    console.error("Waitlist insert failed:", error);
    return Response.json({ error: "We couldn't add you just now. Please try again." }, { status: 500 });
  }
  const { count } = await admin.from("waitlist").select("id", { count: "exact", head: true });
  // Confirmation email. A failure here never blocks the sign-up.
  const mail = waitlistConfirmationEmail({ name: full_name, position: count ?? null });
  const sent = await sendEmail({ to: email, ...mail });
  if (!sent.ok) console.error("Waitlist confirmation email not sent:", sent.error);
  return Response.json({ ok: true, position: count ?? null, emailed: sent.ok });
}
