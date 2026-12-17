// apps/api/src/lib/passwordReset.js
// One-time reset links: the email gets a random token, the database only its SHA-256 hash, valid for one hour.
import { createHash, randomBytes } from "node:crypto";
import { directionOf } from "@qup-dating/shared/languages";

export const RESET_TTL_MS = 60 * 60 * 1000;

export const hashToken = (token) => createHash("sha256").update(token).digest("hex");

export function newResetToken(now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token), expires: new Date(now + RESET_TTL_MS) };
}

export const resetLink = (webUrl, token) => `${webUrl}/reset-password?token=${encodeURIComponent(token)}`;

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The reset email in the person's own language. `t` is tFor(user.locale). */
export function resetEmail(t, { name, link, locale = "en" }) {
  const hello = t("email.resetHello", { name });
  const dir = directionOf(locale);
  const subject = t("email.resetSubject");
  const text = [hello, "", t("email.resetText"), "", link, "", t("email.resetIgnore"), "", "Qup Dating"].join("\n");
  const html = `<!doctype html>
<html lang="${locale}" dir="${dir}">
<body style="margin:0;background:#fdf0f3;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2d0a24">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;padding:32px;text-align:${dir === "rtl" ? "right" : "left"}">
        <tr><td style="font-size:22px;font-weight:700;padding-bottom:20px" dir="ltr"><span style="color:#ec1c5c">&#9829;</span> Qup <span style="color:#ec1c5c">Dating</span></td></tr>
        <tr><td style="font-size:16px;line-height:1.5;padding-bottom:8px">${escapeHtml(hello)}</td></tr>
        <tr><td style="font-size:16px;line-height:1.5;padding-bottom:24px">${escapeHtml(t("email.resetText"))}</td></tr>
        <tr><td style="padding-bottom:24px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#ec1c5c;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:14px 28px;border-radius:999px">${escapeHtml(t("email.resetButton"))}</a></td></tr>
        <tr><td style="font-size:13px;line-height:1.5;color:#7a5a6e;padding-bottom:12px">${escapeHtml(t("email.resetIgnore"))}</td></tr>
        <tr><td style="font-size:12px;line-height:1.5;color:#a08898;word-break:break-all" dir="ltr">${escapeHtml(link)}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, text, html };
}
