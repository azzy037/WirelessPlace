import "server-only";
import { Resend } from "resend";

export type EmailMessage = { to: string; subject: string; text: string; html?: string };

/**
 * Sends email through Resend. With no RESEND_API_KEY the message is skipped
 * (logged without the recipient address) so local dev and tests never fail.
 */
export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[email] skipped (no RESEND_API_KEY): "${msg.subject}"`);
    return false;
  }
  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || "Wireless Place <onboarding@resend.dev>",
      to: msg.to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html ?? textToHtml(msg.text),
    });
    if (error) {
      console.error(`[email] send failed: ${error.name}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`[email] send failed: ${(e as Error).name}`);
    return false;
  }
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function textToHtml(text: string) {
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:16px;line-height:1.5;color:#0f172a">${escapeHtml(text)
    .split("\n\n")
    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
    .join("")}</div>`;
}
