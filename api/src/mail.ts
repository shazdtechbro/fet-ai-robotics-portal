import nodemailer from "nodemailer";

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;

function mailer() {
  if (transport) return transport;
  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  if (!user || !pass) throw new Error("SMTP_USER and SMTP_PASS must be set");
  // Gmail with an App Password. Pooled so bulk sends reuse a few connections.
  transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: pass.replace(/\s+/g, "") }, pool: true, maxConnections: 3, maxMessages: 100 });
  return transport;
}

export const frontendUrl = (path = "") => `${(process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/$/, "")}${path}`;

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

// Brand tokens (DESIGN.md), inlined because email clients ignore stylesheets.
const C = { primary: "#1E6F5C", primarySoft: "#D3ECE4", ink: "#1B1C1A", ink2: "#45474A", muted: "#6B6D68", line: "#E3E2DC", canvas: "#FBFAF7", surface: "#FFFFFF" };
const FONT = "'Google Sans', Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif";

/** Paragraphs from plain text. Blocks of "1. …" lines become a numbered list, "- …" lines a bulleted list. */
function bodyHtml(text: string) {
  return text.trim().split(/\n{2,}/).map((block) => {
    const lines = block.split("\n");
    const numbered = lines.length > 1 && lines.slice(1).every((l) => /^\d+\.\s/.test(l)) ? lines : lines.every((l) => /^\d+\.\s/.test(l)) ? lines : null;
    if (numbered) {
      const head = /^\d+\.\s/.test(numbered[0]) ? "" : `<p style="margin:0 0 8px;font-size:16px;line-height:26px;color:${C.ink};">${esc(numbered[0])}</p>`;
      const items = numbered.filter((l) => /^\d+\.\s/.test(l)).map((l) => `<li style="margin:0 0 6px;padding-left:4px;">${esc(l.replace(/^\d+\.\s/, ""))}</li>`).join("");
      return `${head}<ol style="margin:0 0 20px;padding-left:22px;font-size:16px;line-height:26px;color:${C.ink};">${items}</ol>`;
    }
    if (lines.every((l) => /^-\s/.test(l))) {
      return `<ul style="margin:0 0 20px;padding-left:22px;font-size:16px;line-height:26px;color:${C.ink};">${lines.map((l) => `<li style="margin:0 0 6px;">${esc(l.slice(2))}</li>`).join("")}</ul>`;
    }
    return `<p style="margin:0 0 20px;font-size:16px;line-height:26px;color:${C.ink};">${lines.map(esc).join("<br>")}</p>`;
  }).join("");
}

/** The portal's look in an email: warm canvas, white card, one green button. Table-based for Gmail and Outlook. */
export function emailHtml(text: string, cta?: { label: string; url: string }) {
  const preheader = esc(text.replace(/\s+/g, " ").replace(/^(Hi|Hey|Hello)\s+[^,]+,\s*/i, "").slice(0, 110));
  const button = cta ? `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px;">
      <tr><td align="center" bgcolor="${C.primary}" style="border-radius:999px;">
        <a href="${esc(cta.url)}" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:15px;font-weight:600;line-height:20px;color:#FFFFFF;text-decoration:none;border-radius:999px;">${esc(cta.label)}</a>
      </td></tr>
    </table>` : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>AI &amp; Robotics Bloc</title></head>
<body style="margin:0;padding:0;background:${C.canvas};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.canvas};">${preheader}&#8202;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.canvas}" style="background:${C.canvas};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;font-family:${FONT};">
      <tr><td style="padding:0 4px 20px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td width="36" height="36" align="center" valign="middle" bgcolor="${C.primary}" style="width:36px;height:36px;border-radius:10px;color:#FFFFFF;font-family:${FONT};font-size:13px;font-weight:700;letter-spacing:0.5px;">AI</td>
          <td style="padding-left:12px;font-family:${FONT};">
            <div style="font-size:15px;line-height:20px;font-weight:600;color:${C.ink};">AI &amp; Robotics Bloc</div>
            <div style="font-size:12px;line-height:16px;color:${C.muted};">Forum for Emerging Technology</div>
          </td>
        </tr></table>
      </td></tr>
      <tr><td bgcolor="${C.surface}" style="background:${C.surface};border:1px solid ${C.line};border-radius:16px;padding:32px 28px;">
        ${bodyHtml(text)}
        ${button}
      </td></tr>
      <tr><td style="padding:20px 8px 0;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted};">
        You're receiving this because you're part of the AI &amp; Robotics Bloc learning portal, University of Lagos.
        <a href="${esc(frontendUrl("/app"))}" style="color:${C.primary};text-decoration:underline;">Open the portal</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

export async function sendMail(to: string, subject: string, text: string, cta?: { label: string; url: string }) {
  const fromName = process.env.MAIL_FROM_NAME ?? "AI & Robotics Bloc";
  await mailer().sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text: cta ? `${text}\n\n${cta.label}: ${cta.url}` : text,
    html: emailHtml(text, cta),
  });
}
