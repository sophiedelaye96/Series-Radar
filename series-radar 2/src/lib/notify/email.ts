import nodemailer from "nodemailer";
import { env, isEmailEnabled } from "../env";

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
function getTransport() {
  if (!isEmailEnabled()) return null;
  transport ??= nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
  });
  return transport;
}

export type MailItem = { title: string; body: string; url: string; score: number };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function renderMail(heading: string, items: MailItem[]) {
  const rows = items
    .map(
      (i) => `<tr><td style="padding:16px 0;border-bottom:1px solid #2a2c36">
  <a href="${esc(i.url)}" style="color:#eeecf5;font-size:16px;font-weight:600;text-decoration:none">${esc(i.title)}</a>
  <div style="color:#a3a1b3;font-size:14px;line-height:1.5;margin-top:4px">${esc(i.body)}</div>
  <div style="color:#9d8cff;font-size:13px;margin-top:6px">Compatibilité ${i.score} %</div></td></tr>`,
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#15161c;font-family:Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="font-family:Georgia,serif;font-size:28px;color:#eeecf5;padding-bottom:4px">Series Radar</td></tr>
<tr><td style="color:#a3a1b3;font-size:14px;padding-bottom:24px">${esc(heading)}</td></tr>
${rows}
<tr><td style="color:#6f6d80;font-size:12px;padding-top:24px">Stop searching. Start watching. — Réglages des notifications : <a href="${esc(env.appUrl)}/settings" style="color:#9d8cff">${esc(env.appUrl)}/settings</a></td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendMail(to: string, subject: string, heading: string, items: MailItem[]) {
  const t = getTransport();
  if (!t) return false;
  const text = items.map((i) => `${i.title}\n${i.body}\nCompatibilité ${i.score} % — ${i.url}`).join("\n\n");
  await t.sendMail({ from: env.mailFrom, to, subject, text, html: renderMail(heading, items) });
  return true;
}
