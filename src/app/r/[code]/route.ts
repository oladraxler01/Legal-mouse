import { NextResponse } from "next/server";
import { REF_COOKIE, isRaceCode } from "@/lib/race";
import { isWaitlistMode } from "@/lib/waitlistMode";

/** An ambassador's invite link: remembers their code for 30 days, then sends the student to sign up. */
export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await ctx.params).code || "").trim().toUpperCase();
  const base = new URL(req.url);
  if (!isRaceCode(code)) return NextResponse.redirect(new URL("/ambassadors", base));
  const to = new URL(isWaitlistMode() ? "/waitlist" : "/register", base);
  to.searchParams.set("ref", code);
  const res = NextResponse.redirect(to);
  res.cookies.set(REF_COOKIE, code, { maxAge: 60 * 60 * 24 * 30, path: "/", sameSite: "lax", secure: base.protocol === "https:" });
  return res;
}
