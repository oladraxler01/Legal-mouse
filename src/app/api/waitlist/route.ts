import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { sendEmail } from "@/lib/email";
import { waitlistConfirmationEmail } from "@/lib/emailTemplates";

export const runtime = "nodejs";

const ROLES = ["student", "lecturer", "lawyer", "other"];
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

type Existing = { status: "account" | "invited" | "waiting"; position: number | null; joinedAt: string | null };

/** Has this email already joined the waitlist, been invited, or got an account? */
async function findExisting(admin: ReturnType<typeof getAdminSupabase>, email: string): Promise<Existing | null> {
  const { data: row } = await admin.from("waitlist").select("created_at, invited_at").eq("email", email).maybeSingle();
  // Existing app account (early users created before the waitlist existed, or invitees who registered).
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data) break;
    if (data.users.some((u) => (u.email || "").toLowerCase() === email)) return { status: "account", position: null, joinedAt: row?.created_at ?? null };
    if (data.users.length < 1000) break;
  }
  if (!row) return null;
  const { count } = await admin.from("waitlist").select("id", { count: "exact", head: true }).lte("created_at", row.created_at);
  return { status: row.invited_at ? "invited" : "waiting", position: count ?? null, joinedAt: row.created_at };
}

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
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

  // Step 1 check: tell people straight away if they've already signed up.
  if (b.check === true) {
    if (!validEmail) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
    const found = await findExisting(getAdminSupabase(), email);
    return Response.json(found ? { already: true, ...found } : { already: false });
  }

  if (full_name.length < 2) return Response.json({ error: "Please enter your name." }, { status: 400 });
  if (!validEmail) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  const role = ROLES.includes(b.role) ? b.role : "other";
  const interests = Array.isArray(b.interests) ? b.interests.filter((x: unknown) => typeof x === "string").slice(0, 10).map((x: string) => x.slice(0, 60)) : [];

  const admin = getAdminSupabase();
  const found = await findExisting(admin, email);
  if (found) return Response.json({ ok: true, already: true, ...found });

  const row: Record<string, unknown> = {
    full_name,
    email,
    phone: clean(b.phone, 30) || null,
    role,
    institution: clean(b.institution, 160) || null,
    level: clean(b.level, 60) || null,
    interests,
    heard_from: clean(b.heard_from, 80) || null,
    note: clean(b.note, 1000) || null,
    source: clean(b.source, 80) || (clean(b.ref_code, 30) ? "ambassador link" : "waitlist page"),
    ...(/^[A-Z0-9]{2,16}-[A-Z0-9]{2,10}$/i.test(clean(b.ref_code, 30)) ? { ref_code: clean(b.ref_code, 30).toUpperCase() } : {}),
  };
  let { error } = await admin.from("waitlist").insert(row);
  // Before the Campus Race database update, the ref_code column doesn't exist: save without it.
  if (error && "ref_code" in row && /ref_code/.test(error.message)) {
    delete row.ref_code;
    ({ error } = await admin.from("waitlist").insert(row));
  }
  if (error) {
    if (error.code === "23505") return Response.json({ ok: true, already: true, status: "waiting", position: null });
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
