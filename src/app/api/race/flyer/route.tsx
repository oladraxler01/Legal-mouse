/* eslint-disable @next/next/no-img-element -- images inside a generated PNG, not a web page */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import QRCode from "qrcode";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { refLink, schoolLabel } from "@/lib/race";

export const runtime = "nodejs";

const b64 = async (b: Promise<Buffer>, type: string) => `data:${type};base64,${(await b).toString("base64")}`;

/** The ambassador's own flyer (1080×1350): their name, school, code and a QR code to their link. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const db = getAdminSupabase();
  const { data: amb } = await db.from("race_ambassadors").select("code, school, status").eq("user_id", user.id).maybeSingle();
  if (!amb?.code || !["approved", "paused"].includes(amb.status as string)) {
    return Response.json({ error: "Your code isn't ready yet." }, { status: 404 });
  }
  const { data: prof } = await db.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const name = ((prof?.full_name as string) || (user.user_metadata?.full_name as string) || "").trim();
  const code = amb.code as string;
  const link = refLink(code);

  const [qr, logo, mouse, m800, m700, i500, i700] = await Promise.all([
    QRCode.toDataURL(link, { margin: 0, width: 360, errorCorrectionLevel: "M", color: { dark: "#2a004d", light: "#ffffff" } }),
    b64(readFile(join(process.cwd(), "public/icons/icon-192-v2.png")), "image/png"),
    b64(readFile(join(process.cwd(), "assets/flyer-mouse.jpg")), "image/jpeg"),
    readFile(join(process.cwd(), "assets/fonts/manrope-latin-800-normal.woff")),
    readFile(join(process.cwd(), "assets/fonts/manrope-latin-700-normal.woff")),
    readFile(join(process.cwd(), "assets/fonts/inter-latin-500-normal.woff")),
    readFile(join(process.cwd(), "assets/fonts/inter-latin-700-normal.woff")),
  ]);

  const purple = "#6e00c1";
  const feature = (t: string) => (
    <div style={{ display: "flex", alignItems: "center", gap: 14, width: 476, height: 84, padding: "0 22px", background: "#fff", border: "2px solid #eadff5", borderRadius: 24, fontSize: 27, fontWeight: 700 }}>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={purple} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
      {t}
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: 1080, height: 1350, display: "flex", flexDirection: "column", background: "linear-gradient(180deg,#ffffff 0%,#f6eefe 100%)", color: "#1b1b1b", fontFamily: "Inter", padding: "44px 52px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <img src={logo} width={68} height={68} style={{ borderRadius: 18 }} alt="" />
          <div style={{ fontFamily: "Manrope", fontWeight: 800, fontSize: 34 }}>Legal Mouse</div>
          <div style={{ marginLeft: "auto", fontSize: 21, fontWeight: 700, letterSpacing: 4, color: purple, border: "2px solid #d9c6ef", borderRadius: 40, padding: "10px 20px" }}>CAMPUS RACE</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 32, marginTop: 60 }}>
          <img src={mouse} width={240} height={240} style={{ borderRadius: 999, border: "8px solid #fff", background: "#efe4fa" }} alt="" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 23, fontWeight: 700, letterSpacing: 6, color: purple }}>I&apos;M YOUR AMBASSADOR</div>
            <div style={{ fontFamily: "Manrope", fontWeight: 800, fontSize: 70, lineHeight: 1.05, marginTop: 8 }}>Study law</div>
            <div style={{ fontFamily: "Manrope", fontWeight: 800, fontSize: 70, lineHeight: 1.05 }}>smarter.</div>
          </div>
        </div>

        <div style={{ fontSize: 30, lineHeight: 1.5, color: "#3d3646", marginTop: 52 }}>
          Summary notes for your courses, cases sorted by course, statutes, an AI legal assistant and moot court practice. Built for Nigerian law students.
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 40 }}>
          {feature("First 5 topics free")}
          {feature("Works offline")}
          {feature("All cases free")}
          {feature("AI Assistant")}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 56, background: purple, color: "#fff", borderRadius: 36, padding: "32px 36px" }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 5, opacity: 0.85 }}>USE MY CODE</div>
            <div style={{ fontFamily: "Manrope", fontWeight: 800, fontSize: code.length > 12 ? 50 : 62, letterSpacing: 3, marginTop: 4 }}>{code}</div>
            <div style={{ fontSize: 24, opacity: 0.9, marginTop: 2 }}>{link.replace("https://", "")}</div>
          </div>
          <div style={{ display: "flex", background: "#fff", borderRadius: 24, padding: 16 }}>
            <img src={qr} width={168} height={168} alt="" />
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", fontSize: 23, color: "#7a7186", marginTop: 26 }}>
          {`Scan to join${name ? ` · ${name}` : ""}${amb.school ? `, ${schoolLabel(amb.school as string)}` : ""} Campus Ambassador`}
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: [
        { name: "Manrope", data: m800, weight: 800, style: "normal" },
        { name: "Manrope", data: m700, weight: 700, style: "normal" },
        { name: "Inter", data: i500, weight: 500, style: "normal" },
        { name: "Inter", data: i700, weight: 700, style: "normal" },
      ],
      headers: { "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename="Legal-Mouse-${code}.png"` },
    }
  );
}
