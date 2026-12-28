import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { LAW_SCHOOLS, RACE_LEVELS, raceEnded } from "@/lib/race";

/** Public ambassador application: no account needed. Saved for an admin to approve. */
export async function POST(req: Request) {
  if (raceEnded()) return Response.json({ error: "The Campus Race has ended." }, { status: 400 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const str = (k: string, max: number) => (typeof b[k] === "string" ? (b[k] as string).trim().slice(0, max) : "");

  const full_name = str("name", 120);
  const email = str("email", 200).toLowerCase();
  const school = str("school", 160);
  const level = str("level", 20);
  const whatsapp = str("whatsapp", 30);
  const digits = whatsapp.replace(/\D/g, "");

  if (full_name.length < 3 || !full_name.includes(" ")) return Response.json({ error: "Enter your full name (first and last name)." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  if (str("confirmEmail", 200).toLowerCase() !== email) return Response.json({ error: "The two email addresses don't match." }, { status: 400 });
  if (school.length < 3) return Response.json({ error: "Choose your school." }, { status: 400 });
  if (!(RACE_LEVELS as readonly string[]).includes(level)) return Response.json({ error: "Choose your level." }, { status: 400 });
  if (digits.length < 10 || digits.length > 14) return Response.json({ error: "Enter a valid WhatsApp number." }, { status: 400 });
  if (b.agree !== true) return Response.json({ error: "Please tick the box to agree to the rules." }, { status: 400 });
  // A typed-in school is fine, but keep names from the list exactly as they are.
  const known = LAW_SCHOOLS.find((s) => s.name.toLowerCase() === school.toLowerCase());

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
  const db = getAdminSupabase();

  // At most 5 applications from one network an hour.
  if (ip) {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from("race_applications").select("id", { count: "exact", head: true }).eq("ip", ip).gte("created_at", since);
    if ((count ?? 0) >= 5) return Response.json({ error: "Too many applications from this network. Try again in an hour." }, { status: 429 });
  }

  const row = { full_name, email, school: known?.name || school, level, whatsapp, ip };
  const { data: cur, error: readErr } = await db.from("race_applications").select("id, status").eq("email", email).maybeSingle();
  if (readErr) {
    const missing = /race_applications/.test(readErr.message);
    console.error("race apply:", readErr.message);
    return Response.json({ error: missing ? "Applications open soon. Please try again later." : "Something went wrong. Please try again." }, { status: 500 });
  }
  if (cur?.status === "approved") return Response.json({ status: "approved" });

  const { error } = cur
    ? await db.from("race_applications").update({ ...row, status: "pending", decided_at: null }).eq("id", cur.id)
    : await db.from("race_applications").insert(row);
  if (error) {
    console.error("race apply:", error.message);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
  return Response.json({ status: "pending" });
}
