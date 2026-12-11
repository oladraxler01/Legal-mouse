// Sends transactional email. Server-side only.
// Option 1 (recommended): Resend. Set RESEND_API_KEY and EMAIL_FROM (an address on a domain verified in Resend).
// Option 2: any SMTP account, e.g. Gmail with an App Password. Set SMTP_USER and SMTP_PASS
//           (and SMTP_HOST / SMTP_PORT if not Gmail).
import nodemailer from "nodemailer";

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://legal-mouse.vercel.app").replace(/\/$/, "");

export const emailConfigured = () => !!(process.env.RESEND_API_KEY || (process.env.SMTP_USER && process.env.SMTP_PASS));

// What the admin page shows: is sending set up, and through what. Never exposes a password.
export function emailSetup(): { configured: boolean; via: string; from: string | null; missing: string[] } {
  if (process.env.RESEND_API_KEY) return { configured: true, via: "Resend", from: process.env.EMAIL_FROM || "onboarding@resend.dev", missing: [] };
  const missing = ["SMTP_USER", "SMTP_PASS"].filter((k) => !process.env[k]);
  return {
    configured: missing.length === 0,
    via: `SMTP (${process.env.SMTP_HOST || "smtp.gmail.com"})`,
    from: process.env.EMAIL_FROM || (process.env.SMTP_USER ? `Legal Mouse <${process.env.SMTP_USER}>` : null),
    missing,
  };
}

// Turns raw SMTP/Gmail errors into something an admin can act on.
function explain(err: unknown): string {
  const e = err as { message?: string; responseCode?: number; code?: string };
  const msg = e?.message || String(err);
  if (e?.responseCode === 535 || /Invalid login|Username and Password not accepted|BadCredentials/i.test(msg))
    return "Gmail rejected the login. Check SMTP_USER is the full Gmail address and SMTP_PASS is a 16-letter App Password (not your normal password), then redeploy.";
  if (/Daily user sending limit|5\.4\.5|quota/i.test(msg)) return "Gmail's daily sending limit was reached. Try again tomorrow, or switch to Resend.";
  if (e?.code === "ETIMEDOUT" || e?.code === "ECONNECTION" || /timeout/i.test(msg)) return `Couldn't reach the email server in time (${msg}). Check SMTP_HOST / SMTP_PORT.`;
  if (e?.responseCode === 550 || e?.responseCode === 553) return `The address was refused: ${msg}`;
  return msg;
}

export async function sendEmail(mail: Mail): Promise<{ ok: boolean; error?: string }> {
  try {
    if (process.env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || "Legal Mouse <onboarding@resend.dev>",
          to: [mail.to],
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          reply_to: process.env.EMAIL_REPLY_TO || undefined,
        }),
      });
      if (!res.ok) return { ok: false, error: `Resend ${res.status}: ${(await res.text()).slice(0, 300)}` };
      return { ok: true };
    }
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      const port = Number(process.env.SMTP_PORT || 465);
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port,
        secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS?.replace(/\s+/g, "") },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
      await transport.sendMail({
        from: process.env.EMAIL_FROM || `Legal Mouse <${process.env.SMTP_USER}>`,
        to: mail.to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        replyTo: process.env.EMAIL_REPLY_TO || undefined,
      });
      return { ok: true };
    }
    return { ok: false, error: "Email isn't set up yet (add RESEND_API_KEY, or SMTP_USER and SMTP_PASS, in Vercel)." };
  } catch (err) {
    return { ok: false, error: explain(err) };
  }
}
