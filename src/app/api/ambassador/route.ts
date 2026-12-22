// Public ambassador pass link: GET checks a link, POST signs an ambassador up.
import { ambassadorAdmin, isPassToken, passEndsAt, type PassRow, type PassState } from "@/lib/ambassador";

async function lookup(token: string) {
  const db = ambassadorAdmin();
  const { data } = await db.from("ambassador_passes").select("*").eq("token", token).maybeSingle<PassRow>();
  if (!data) return { db, pass: null, state: "invalid" as PassState };
  if (passEndsAt(data) <= Date.now()) return { db, pass: data, state: "closed" as PassState };
  const { count } = await db.from("ambassadors").select("id", { count: "exact", head: true }).eq("pass_id", data.id);
  return { db, pass: data, state: ((count ?? 0) >= data.max_uses ? "full" : "open") as PassState };
}

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!isPassToken(token)) return Response.json({ state: "invalid" });
  try {
    const { pass, state } = await lookup(token);
    return Response.json({ state, label: pass?.label ?? null, ends_at: pass ? new Date(passEndsAt(pass)).toISOString() : null });
  } catch {
    return Response.json({ state: "invalid" }, { status: 500 });
  }
}

const CLAIM_MSG: Record<string, string> = {
  invalid: "This ambassador link isn't valid.",
  closed: "This ambassador link has closed.",
  full: "This link is full.",
  taken: "This email has already been used for an ambassador pass. Log in instead.",
};

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const token = body?.token;
  const email = String(body?.email ?? "").trim().toLowerCase();
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const password = String(body?.password ?? "");
  if (!isPassToken(token)) return Response.json({ error: CLAIM_MSG.invalid }, { status: 400 });
  if (!name) return Response.json({ error: "Please enter your name." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return Response.json({ error: "Please enter a valid email." }, { status: 400 });
  if (password.length < 8) return Response.json({ error: "Use a password of at least 8 characters." }, { status: 400 });

  try {
    const db = ambassadorAdmin();
    const { data: claim, error: claimErr } = await db.rpc("claim_ambassador_seat", { p_token: token, p_email: email, p_name: name });
    if (claimErr) throw claimErr;
    const result = String(claim);
    if (!result.startsWith("ok:")) return Response.json({ error: CLAIM_MSG[result] ?? CLAIM_MSG.invalid, state: result }, { status: 409 });
    const rowId = result.slice(3);

    const { data: pass } = await db.from("ambassador_passes").select("expires_at, closed_at").eq("token", token).single<PassRow>();
    const until = new Date(passEndsAt(pass!)).toISOString();

    const { data: created, error: userErr } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
      app_metadata: { ambassador_until: until },
    });
    if (userErr || !created.user) {
      await db.from("ambassadors").delete().eq("id", rowId);
      const exists = /already|registered|exists/i.test(userErr?.message ?? "");
      return Response.json(
        { error: exists ? "An account with this email already exists. Log in instead." : "We couldn't create your account. Please try again." },
        { status: exists ? 409 : 500 },
      );
    }
    await db.from("ambassadors").update({ user_id: created.user.id }).eq("id", rowId);
    return Response.json({ ok: true, ends_at: until });
  } catch {
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
