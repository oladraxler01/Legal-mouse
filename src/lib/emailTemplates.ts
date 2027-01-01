// Branded HTML emails. Table layout and inline styles so they render in Gmail, Outlook and Apple Mail.
import { SITE_URL } from "@/lib/email";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const firstName = (n: string) => esc((n || "").trim().split(/\s+/)[0] || "there");

const PURPLE = "#6e00c1";
const font = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

function layout(preheader: string, body: string, opts: { tag?: string; why?: string } = {}) {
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
      <td align="right" style="${font}color:#e9d5ff;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase">${opts.tag || "Early access"}</td>
    </tr></table>
  </td></tr>
  ${body}
  <tr><td style="padding:24px 36px 30px;border-top:1px solid #eee7f5">
    <p style="${font}margin:0 0 6px;color:#1f1b24;font-size:14px;font-weight:700">The Legal Mouse Team</p>
    <p style="${font}margin:0 0 14px;color:#6b6475;font-size:13px;line-height:1.5">Built for Nigerian law students, by people who've been there.</p>
    <p style="${font}margin:0;color:#9a93a3;font-size:11px;line-height:1.5">${opts.why ? esc(opts.why) : `You're receiving this because you joined the Legal Mouse waitlist at <a href="${SITE_URL}/waitlist" style="color:#9a93a3">${SITE_URL.replace(/^https?:\/\//, "")}</a>. If this wasn't you, you can ignore this email, or reply and we'll remove you.`}</p>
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
    <p style="${font}margin:0 0 24px;color:#4a4453;font-size:15px;line-height:1.65">Legal Mouse is live! Open the button below on your phone: create your account, then add the app to your home screen. It's your personal invite, so please don't share it.</p>
    ${button(p.link, "Get the app and create my account")}
    <p style="${font}margin:14px 0 0;color:#6b6475;font-size:14px;line-height:1.5">Or visit our website: <a href="https://legal-mouse.app" style="color:${PURPLE};font-weight:700;text-decoration:none">legal-mouse.app</a></p>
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
    text: `You're in, ${(p.name || "").split(" ")[0] || "there"}!\n\nLegal Mouse is live! Open this link on your phone to create your account and add the app (please don't share it):\n${p.link}\n\nOur website: https://legal-mouse.app\n\nThe Legal Mouse Team`,
  };
}

/** Sent once after a payment is confirmed: what they paid and what they got. */
export function paymentReceiptEmail(p: { name: string; item: string; amountNgn: number; reference: string; paidAt: string; expires?: string | null; whatYouGet: string[]; openPath: string }) {
  const money = `&#8358;${p.amountNgn.toLocaleString("en-NG")}`;
  const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
  const row = (k: string, v: string) =>
    `<tr><td style="${font}padding:9px 0;color:#6b6475;font-size:14px;border-bottom:1px solid #f0ebf5">${k}</td><td align="right" style="${font}padding:9px 0;color:#1f1b24;font-size:14px;font-weight:700;border-bottom:1px solid #f0ebf5">${v}</td></tr>`;
  const body = `
  <tr><td style="padding:36px 36px 8px">
    <p style="${font}margin:0 0 6px;color:${PURPLE};font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Payment received</p>
    <h1 style="${font}margin:0 0 14px;color:#1f1b24;font-size:28px;line-height:1.2;font-weight:800">Thank you, ${firstName(p.name)}! &#9989;</h1>
    <p style="${font}margin:0 0 20px;color:#4a4453;font-size:15px;line-height:1.65">Your payment went through and <b>${esc(p.item)}</b> is now active on your account.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">
      ${row("Item", esc(p.item))}
      ${row("Amount paid", money)}
      ${row("Date", when(p.paidAt))}
      ${p.expires ? row("Active until", when(p.expires)) : ""}
      ${row("Reference", `<span style="font-family:monospace;font-size:12px">${esc(p.reference)}</span>`)}
    </table>
    <p style="${font}margin:0 0 10px;color:#1f1b24;font-size:16px;font-weight:700">What you get</p>
    ${p.whatYouGet.map((t) => `<p style="${font}margin:0 0 8px;color:#4a4453;font-size:14px;line-height:1.5">&#10003;&nbsp; ${esc(t)}</p>`).join("")}
    <div style="height:18px"></div>
    ${button(`${SITE_URL}${p.openPath}`, "Open Legal Mouse")}
  </td></tr>
  <tr><td style="padding:22px 36px 30px">
    <p style="${font}margin:0;color:#6b6475;font-size:13px;line-height:1.6">Keep this email as your receipt. Questions about this payment? Reply to this email with your reference number and we'll help.</p>
  </td></tr>`;
  return {
    subject: `Your Legal Mouse receipt: ${p.item}`,
    html: layout(`Payment received: ${p.item}, ${p.amountNgn.toLocaleString("en-NG")} naira.`, body, {
      tag: "Receipt",
      why: "You're receiving this because you made a payment on Legal Mouse.",
    }),
    text: `Thank you, ${(p.name || "").split(" ")[0] || "there"}!\n\nPayment received: ${p.item}\nAmount: NGN ${p.amountNgn.toLocaleString("en-NG")}\nDate: ${when(p.paidAt)}${p.expires ? `\nActive until: ${when(p.expires)}` : ""}\nReference: ${p.reference}\n\nWhat you get:\n${p.whatYouGet.map((t) => "- " + t).join("\n")}\n\nOpen Legal Mouse: ${SITE_URL}${p.openPath}\n\nKeep this email as your receipt. Questions? Reply with your reference number.\n\nThe Legal Mouse Team`,
  };
}

/** Sent when an admin approves or adds a Campus Race ambassador. */
export function raceAmbassadorEmail(p: { name: string; school: string; code: string; link: string; racePage: string; installPage: string; endsLabel: string; prizes: string[]; setupLink?: string }) {
  const share = `https://wa.me/?text=${encodeURIComponent(`Legal Mouse is the study app for Nigerian law students: summary notes, cases, statutes and an AI legal assistant. Join with my link: ${p.link}`)}`;
  const steps = [
    ["Open your link", `They open <b style="color:#1f1b24">${esc(p.link.replace(/^https?:\/\//, ""))}</b> on their phone, or scan the QR code on your flyer.`],
    ["Sign up", "Your code is added for them automatically. No app store needed."],
    ["Add to Home Screen", "<b style=\"color:#1f1b24\">iPhone:</b> in Safari, tap Share, then Add to Home Screen.<br><b style=\"color:#1f1b24\">Android:</b> in Chrome, tap the menu (3 dots), then Install app or Add to Home screen."],
    ["Open the app", "They count for you once they open Legal Mouse for the first time."],
  ];
  const body = `
  <tr><td style="padding:36px 36px 8px">
    <p style="${font}margin:0 0 6px;color:${PURPLE};font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Campus Race</p>
    <h1 style="${font}margin:0 0 14px;color:#1f1b24;font-size:28px;line-height:1.2;font-weight:800">You're a Campus Ambassador, ${firstName(p.name)}</h1>
    <p style="${font}margin:0 0 22px;color:#4a4453;font-size:15px;line-height:1.65">You're now a Legal Mouse ambassador for <b style="color:#1f1b24">${esc(p.school)}</b>. Share your link with law students in your school. The top 3 ambassadors on ${esc(p.endsLabel)} win <b style="color:#1f1b24">${p.prizes.map(esc).join(", ")}</b>.</p>
  </td></tr>
  ${
    p.setupLink
      ? `<tr><td style="padding:0 36px 18px">
    <table role="presentation" width="100%" style="background:#faf8fc;border:1px solid #eee7f5;border-radius:16px"><tr><td style="padding:18px 20px">
      <p style="${font}margin:0 0 4px;color:#1f1b24;font-size:15px;font-weight:700">First, set up your account</p>
      <p style="${font}margin:0 0 14px;color:#4a4453;font-size:14px;line-height:1.55">We've made your Legal Mouse account with this email. Choose a password to open your ambassador page, see your rank and download your flyer.</p>
      ${button(p.setupLink, "Set my password")}
    </td></tr></table>
  </td></tr>`
      : ""
  }
  <tr><td style="padding:0 36px 8px">
    <table role="presentation" width="100%" style="background:#f6efff;border:1.5px dashed #d9bdf6;border-radius:16px"><tr><td style="padding:20px 22px">
      <p style="${font}margin:0;color:#6b6475;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Your code</p>
      <p style="${font}margin:4px 0 2px;color:${PURPLE};font-size:30px;font-weight:800;letter-spacing:.5px">${esc(p.code)}</p>
      <a href="${p.link}" style="${font}color:#4a4453;font-size:14px;text-decoration:none">${esc(p.link.replace(/^https?:\/\//, ""))}</a>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:18px 36px 6px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="padding-right:10px">${button(share, "Share on WhatsApp")}</td>
      <td><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:12px;border:1.5px solid ${PURPLE}"><a href="${p.racePage}" style="${font}display:inline-block;padding:12.5px 22px;color:${PURPLE};font-size:15px;font-weight:700;text-decoration:none">My rank and flyer</a></td></tr></table></td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:22px 36px 4px">
    <p style="${font}margin:0 0 12px;color:#1f1b24;font-size:16px;font-weight:700">How your classmates get the app</p>
    ${steps
      .map(
        ([t, d], i) => `<table role="presentation" width="100%" style="margin:0 0 12px"><tr>
      <td width="38" valign="top"><div style="${font}width:26px;height:26px;border-radius:13px;background:${PURPLE};color:#fff;font-size:13px;font-weight:700;text-align:center;line-height:26px">${i + 1}</div></td>
      <td style="${font}color:#4a4453;font-size:14px;line-height:1.55"><b style="color:#1f1b24">${t}</b><br>${d}</td></tr></table>`
      )
      .join("")}
    <p style="${font}margin:4px 0 0;color:#6b6475;font-size:13px">Step-by-step pictures: <a href="${p.installPage}" style="color:${PURPLE}">${esc(p.installPage.replace(/^https?:\/\//, ""))}</a></p>
  </td></tr>
  <tr><td style="padding:18px 36px 30px">
    <table role="presentation" width="100%" style="background:#fff8e6;border-radius:12px"><tr><td style="${font}padding:14px 16px;color:#6b5a2e;font-size:13px;line-height:1.55">
      <b style="color:#1f1b24">Fair play.</b> Only invite real law students. Fake or repeated sign-ups are removed and can cost you your place.
    </td></tr></table>
  </td></tr>`;
  return {
    subject: `You're the Legal Mouse ambassador for ${p.school.replace(/^.*\(([^)]+)\)\s*$/, "$1")}. Your code is ${p.code}`,
    html: layout(`Your code is ${p.code}. Share it with law students in your school.`, body, {
      tag: "Campus Race",
      why: "You're receiving this because you were made a Legal Mouse Campus Race ambassador. If this wasn't you, reply and we'll remove you.",
    }),
    text: `You're a Campus Ambassador, ${(p.name || "").split(" ")[0] || "there"}!\n\nYou're now a Legal Mouse ambassador for ${p.school}. The top 3 ambassadors on ${p.endsLabel} win ${p.prizes.join(", ")}.\n\nYour code: ${p.code}\nYour link: ${p.link}\n\nHow your classmates get the app:\n1. Open your link on their phone, or scan the QR code on your flyer.\n2. Sign up. Your code is added automatically.\n3. Add to Home Screen. iPhone: Safari > Share > Add to Home Screen. Android: Chrome > menu > Install app.\n4. Open the app. They count for you once they open it.${p.setupLink ? `\n\nFirst, set up your account (choose a password): ${p.setupLink}` : ""}\n\nSee your rank and get your flyer: ${p.racePage}\nInstall guide: ${p.installPage}\n\nOnly invite real law students. Fake sign-ups are removed.\n\nThe Legal Mouse Team`,
  };
}
