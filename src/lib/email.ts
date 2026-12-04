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
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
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
    return { ok: false, error: (err as Error).message };
  }
}
