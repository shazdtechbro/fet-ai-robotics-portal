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

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/** Plain, readable HTML: the message text, a single optional button, and a footer. */
function html(body: string, cta?: { label: string; url: string }) {
  const paras = esc(body).split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${p.replace(/\n/g, "<br>")}</p>`).join("");
  const button = cta ? `<p style="margin:24px 0"><a href="${esc(cta.url)}" style="background:#1E6F5C;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;display:inline-block;font-weight:500">${esc(cta.label)}</a></p>` : "";
  return `<!doctype html><html><body style="margin:0;background:#FBFAF7;font-family:Arial,Helvetica,sans-serif;color:#1B1C1A">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<div style="font-size:14px;color:#1E6F5C;margin-bottom:24px">AI &amp; Robotics Bloc · Forum for Emerging Technology</div>
<div style="font-size:16px;line-height:24px">${paras}${button}</div>
<div style="border-top:1px solid #E3E2DC;margin-top:32px;padding-top:16px;font-size:12px;line-height:18px;color:#6B6D68">You're receiving this because you joined the AI &amp; Robotics Bloc learning portal, University of Lagos.</div>
</div></body></html>`;
}

export async function sendMail(to: string, subject: string, text: string, cta?: { label: string; url: string }) {
  const fromName = process.env.MAIL_FROM_NAME ?? "AI & Robotics Bloc";
  await mailer().sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text: cta ? `${text}\n\n${cta.label}: ${cta.url}` : text,
    html: html(text, cta),
  });
}

export const frontendUrl = (path = "") => `${(process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/$/, "")}${path}`;
