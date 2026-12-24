// Branded HTML emails. Table layout and inline styles so they render in Gmail, Outlook and Apple Mail.
import { SITE_URL } from "@/lib/email";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const firstName = (n: string) => esc((n || "").trim().split(/\s+/)[0] || "there");

const PURPLE = "#6e00c1";
const font = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

function layout(preheader: string, body: string) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Legal Mouse</title></head>
<body style="margin:0;padding:0;background:#f4f1f8;${font}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1f8;padding:32px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(60,0,110,.08)">
  <tr><td style="background:${PURPLE};background-image:linear-gradient(135deg,#2a0a4a 0%,#4b1080 55%,#7f22ce 100%);padding:30px 36px">
    <table role="presentation" width="100%"><tr>
      <td style="${font}color:#ffffff;font-size:22px;font-weight:800;letter-spacing:-.3px">&#9878;&#65039; Legal Mouse</td>
      <td align="right" style="${font}color:#e9d5ff;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase">Early access</td>
    </tr></table>
  </td></tr>
  ${body}
  <tr><td style="padding:24px 36px 30px;border-top:1px solid #eee7f5">
    <p style="${font}margin:0 0 6px;color:#1f1b24;font-size:14px;font-weight:700">The Legal Mouse Team</p>
    <p style="${font}margin:0 0 14px;color:#6b6475;font-size:13px;line-height:1.5">Built for Nigerian law students, by people who've been there.</p>
    <p style="${font}margin:0;color:#9a93a3;font-size:11px;line-height:1.5">You're receiving this because you joined the Legal Mouse waitlist at <a href="${SITE_URL}/waitlist" style="color:#9a93a3">${SITE_URL.replace(/^https?:\/\//, "")}</a>. If this wasn't you, you can ignore this email, or reply and we'll remove you.</p>
  </td></tr>
</table>
<p style="${font}color:#9a93a3;font-size:11px;margin:16px 0 0">&copy; ${new Date().getFullYear()} Legal Mouse</p>
</td></tr></table>
</body></html>`;
}

const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:12px;background:${PURPLE}"><a href="${href}" style="${font}display:inline-block;padding:14px 28px;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;border-radius:12px">${label}</a></td></tr></table>`;

const FEATURES = [
  ["&#127891;", "Project Supervisor", "AI supervision for your final-year project, with NALT checks and a mock viva."],
  ["&#9878;&#65039;", "Live Mock Trials", "Argue live in a virtual courtroom with your classmates."],
  ["&#128296;", "Moot Court Coach", "Practise advocacy against an AI judge who questions and scores you."],
  ["&#128218;", "Notes & Authorities", "Summary notes, cases, statutes and templates in one place."],
];

/** Sent right after someone joins the waitlist. */
export function waitlistConfirmationEmail(p: { name: string; position: number | null }) {
  const share = `https://wa.me/?text=${encodeURIComponent(`I just joined the Legal Mouse waitlist, the all-in-one platform for Nigerian law students. Join here: ${SITE_URL}/waitlist`)}`;
  const body = `
  <tr><td style="padding:36px 36px 8px">
    <p style="${font}margin:0 0 6px;color:${PURPLE};font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">You're on the list</p>
    <h1 style="${font}margin:0 0 14px;color:#1f1b24;font-size:28px;line-height:1.2;font-weight:800">Welcome, ${firstName(p.name)}! &#127881;</h1>
    <p style="${font}margin:0 0 22px;color:#4a4453;font-size:15px;line-height:1.65">Thank you for joining the Legal Mouse waitlist. You've secured your spot for early access to the all-in-one platform for Nigerian law students.</p>
  </td></tr>
  ${
    p.position
      ? `<tr><td style="padding:0 36px 8px">
    <table role="presentation" width="100%" style="background:#f6efff;border:1px solid #e6d4fb;border-radius:16px"><tr><td align="center" style="padding:20px">
      <p style="${font}margin:0;color:#6b6475;font-size:13px">Your place in line</p>
      <p style="${font}margin:4px 0 0;color:${PURPLE};font-size:40px;font-weight:800;letter-spacing:-1px">#${p.position.toLocaleString()}</p>
    </td></tr></table>
  </td></tr>`
      : ""
  }
  <tr><td style="padding:22px 36px 4px">
    <p style="${font}margin:0 0 12px;color:#1f1b24;font-size:16px;font-weight:700">What happens next</p>
    ${[
      ["1", "We open Legal Mouse in waves, and waitlist members are invited first."],
      ["2", "When your access is ready, we'll email you a personal sign-up link."],
      ["3", "As a founding member you get early access to new features and a say in what we build."],
    ]
      .map(
        ([n, t]) => `<table role="presentation" width="100%" style="margin:0 0 10px"><tr>
      <td width="34" valign="top"><div style="${font}width:26px;height:26px;border-radius:13px;background:${PURPLE};color:#fff;font-size:13px;font-weight:700;text-align:center;line-height:26px">${n}</div></td>
      <td style="${font}color:#4a4453;font-size:14px;line-height:1.55">${t}</td></tr></table>`
      )
      .join("")}
  </td></tr>
  <tr><td style="padding:14px 36px 8px">
    <p style="${font}margin:0 0 12px;color:#1f1b24;font-size:16px;font-weight:700">What's waiting for you</p>
    ${FEATURES.map(
      ([i, t, d]) => `<table role="presentation" width="100%" style="margin:0 0 10px;background:#faf8fc;border-radius:12px"><tr>
      <td width="44" align="center" style="font-size:20px;padding:12px 0">${i}</td>
      <td style="${font}padding:12px 12px 12px 0"><b style="color:#1f1b24;font-size:14px">${t}</b><br><span style="color:#6b6475;font-size:13px;line-height:1.5">${d}</span></td></tr></table>`
    ).join("")}
  </td></tr>
  <tr><td style="padding:16px 36px 32px">
    <p style="${font}margin:0 0 14px;color:#4a4453;font-size:14px;line-height:1.6">Know a classmate who'd love this? Share the waitlist with them.</p>
    ${button(share, "Share on WhatsApp")}
  </td></tr>`;
  return {
    subject: p.position ? `You're #${p.position.toLocaleString()} on the Legal Mouse waitlist 🎉` : "You're on the Legal Mouse waitlist 🎉",
    html: layout("You've secured your spot for early access to Legal Mouse.", body),
    text: `Welcome, ${(p.name || "").split(" ")[0] || "there"}!\n\nThank you for joining the Legal Mouse waitlist.${p.position ? ` You're #${p.position} in line.` : ""}\n\nWhat happens next:\n1. We open Legal Mouse in waves, and waitlist members are invited first.\n2. When your access is ready, we'll email you a personal sign-up link.\n3. As a founding member you get early access to new features and a say in what we build.\n\nShare the waitlist: ${SITE_URL}/waitlist\n\nThe Legal Mouse Team`,
  };
}

/** Sent when an admin invites someone: their personal sign-up link. */
export function accessInviteEmail(p: { name: string; link: string }) {
  const body = `
  <tr><td style="padding:36px 36px 8px">
    <p style="${font}margin:0 0 6px;color:${PURPLE};font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Your access is ready</p>
    <h1 style="${font}margin:0 0 14px;color:#1f1b24;font-size:28px;line-height:1.2;font-weight:800">You're in, ${firstName(p.name)}! &#128640;</h1>
    <p style="${font}margin:0 0 24px;color:#4a4453;font-size:15px;line-height:1.65">Your wait is over. Your Legal Mouse account is ready to be created. Use the button below: it's your personal invite, so please don't share it.</p>
    ${button(p.link, "Create my account")}
    <p style="${font}margin:18px 0 0;color:#9a93a3;font-size:12px;line-height:1.5">Button not working? Copy this link into your browser:<br><a href="${p.link}" style="color:${PURPLE};word-break:break-all">${p.link}</a></p>
  </td></tr>
  <tr><td style="padding:24px 36px 32px">
    <p style="${font}margin:0 0 12px;color:#1f1b24;font-size:16px;font-weight:700">Where to start</p>
    ${FEATURES.map(
      ([i, t, d]) => `<table role="presentation" width="100%" style="margin:0 0 10px;background:#faf8fc;border-radius:12px"><tr>
      <td width="44" align="center" style="font-size:20px;padding:12px 0">${i}</td>
      <td style="${font}padding:12px 12px 12px 0"><b style="color:#1f1b24;font-size:14px">${t}</b><br><span style="color:#6b6475;font-size:13px;line-height:1.5">${d}</span></td></tr></table>`
    ).join("")}
  </td></tr>`;
  return {
    subject: "Your Legal Mouse access is ready 🚀",
    html: layout("Your wait is over: create your Legal Mouse account.", body),
    text: `You're in, ${(p.name || "").split(" ")[0] || "there"}!\n\nYour Legal Mouse account is ready to be created. Use your personal invite link (please don't share it):\n${p.link}\n\nThe Legal Mouse Team`,
  };
}
