// apps/api/src/lib/mail.js
// Sends email through Resend's HTTP API (no SDK needed). Without RESEND_API_KEY the email is printed to the
// console, so password reset works locally without an email account.
import { env } from "../config/env.js";

/** Returns true when the email was handed over (or printed). Never throws. */
export async function sendMail({ to, subject, text, html, attachments }, { apiKey = env.resendApiKey, from = env.mailFrom, fetchImpl = fetch, log = console } = {}) {
  if (!apiKey) {
    log.log(`\n[email to ${to}] ${subject}\n${text}\n${(attachments ?? []).map((a) => `[attached: ${a.filename}]\n`).join("")}`);
    return true;
  }
  try {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text, html, ...(attachments?.length ? { attachments } : {}) }),
    });
    if (!res.ok) {
      log.error(`Email to ${to} failed: ${res.status} ${await res.text().catch(() => "")}`);
      return false;
    }
    return true;
  } catch (err) {
    log.error(`Email to ${to} failed: ${err.message}`);
    return false;
  }
}
