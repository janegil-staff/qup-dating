// apps/api/src/config/env.js
const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") throw new Error(`Missing environment variable ${name}`);
  return value;
};

const isProd = process.env.NODE_ENV === "production";

export const env = {
  isProd,
  port: Number(process.env.PORT ?? 4000),
  mongoUri: required("MONGODB_URI", isProd ? undefined : "mongodb://127.0.0.1:27017/qup-dating"),
  jwtSecret: required("JWT_SECRET", isProd ? undefined : "dev-only-secret-change-me"),
  corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:8081")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  // The website, for links in emails (password reset)
  webUrl: (process.env.WEB_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  // Email through Resend (resend.com). Without a key, emails are printed in the API's console instead.
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  mailFrom: process.env.MAIL_FROM ?? "Qup Dating <onboarding@resend.dev>",
  // GIFs in chat (free key at partner.klipy.com). Without it, the GIF button doesn't show.
  klipyApiKey: process.env.KLIPY_API_KEY ?? "",
};
