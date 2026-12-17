// apps/api/src/lib/emailCode.js
// Confirming the email address (optional, earns a badge; also used when changing the email): a 6-digit code by email. The database keeps only a hash of it
// (tied to the account), it works for 30 minutes, and 5 wrong tries use it up. No database here, so it's easy to test.
import { createHash, randomInt } from "node:crypto";
import { directionOf } from "@qup-dating/shared/languages";

export const CODE_TTL_MS = 30 * 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;

export const hashCode = (userId, code) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export function newEmailCode(userId, now = Date.now(), random = () => randomInt(0, 1_000_000)) {
  const code = String(random()).padStart(6, "0");
  return { code, hash: hashCode(String(userId), code), expires: new Date(now + CODE_TTL_MS) };
}

/** "ok" · "wrong" (try again) · "expired" (send a new one: too old, or too many wrong tries) */
export function checkCode({ hash, expires, attempts = 0 }, userId, code, now = Date.now()) {
  if (!hash || !expires || new Date(expires).getTime() <= now || attempts >= MAX_CODE_ATTEMPTS) return "expired";
  return hashCode(String(userId), String(code)) === hash ? "ok" : "wrong";
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The code email in the person's own language. `t` is tFor(user.locale). */
export function codeEmail(t, { name, code, locale = "en" }) {
  const hello = t("email.resetHello", { name });
  const dir = directionOf(locale);
  const subject = t("email.codeSubject", { code });
  const text = [hello, "", t("email.codeText"), "", code, "", t("email.codeIgnore"), "", "Qup Dating"].join("\n");
  const html = `<!doctype html>
<html lang="${locale}" dir="${dir}">
<body style="margin:0;background:#fdf0f3;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2d0a24">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;padding:32px;text-align:${dir === "rtl" ? "right" : "left"}">
        <tr><td style="font-size:22px;font-weight:700;padding-bottom:20px" dir="ltr"><span style="color:#ec1c5c">&#9829;</span> Qup <span style="color:#ec1c5c">Dating</span></td></tr>
        <tr><td style="font-size:16px;line-height:1.5;padding-bottom:8px">${escapeHtml(hello)}</td></tr>
        <tr><td style="font-size:16px;line-height:1.5;padding-bottom:20px">${escapeHtml(t("email.codeText"))}</td></tr>
        <tr><td style="padding-bottom:24px" dir="ltr"><span style="display:inline-block;background:#fdf0f3;border-radius:14px;padding:14px 22px;font-size:32px;font-weight:700;letter-spacing:8px;color:#2d0a24;font-family:ui-monospace,Menlo,Consolas,monospace">${escapeHtml(code)}</span></td></tr>
        <tr><td style="font-size:13px;line-height:1.5;color:#7a5a6e">${escapeHtml(t("email.codeIgnore"))}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, text, html };
}
