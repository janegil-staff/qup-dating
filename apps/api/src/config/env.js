// apps/api/src/config/env.js
const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") throw new Error(`Missing environment variable ${name}`);
  return value;
};

const isProd = process.env.NODE_ENV === "production";

// In production, refuse to start with settings that would be unsafe or broken, instead of failing later
if (isProd) {
  const problems = [];
  if ((process.env.JWT_SECRET ?? "").length < 32) problems.push("JWT_SECRET must be at least 32 characters (openssl rand -hex 32)");
  if (!process.env.CORS_ORIGINS) problems.push("CORS_ORIGINS must list the website's address, e.g. https://dating.qupda.com");
  if (!process.env.WEB_URL?.startsWith("https://")) problems.push("WEB_URL must be the website's https address (used in emails)");
  if (problems.length) throw new Error(`Can't start in production:\n - ${problems.join("\n - ")}`);
  for (const [name, what] of [
    ["CLOUDINARY_URL", "photo uploads"],
    ["RESEND_API_KEY", "emails (sign-up codes and password reset)"],
    ["APPLE_PRIVATE_KEY", "revoking Sign in with Apple when an account is deleted (App Store rule)"],
    ["KLIPY_API_KEY", "GIFs in chat"],
    ["LIVEKIT_API_SECRET", "video calls"],
    ["SENTRY_DSN", "error reports"],
    ["SIGHTENGINE_API_SECRET", "automatic checks of new profile photos (nudity, gore)"],
    ["PROXY_SECRET", "per-visitor rate limits for the website"],
  ]) {
    if (!process.env[name] && !(name === "CLOUDINARY_URL" && process.env.CLOUDINARY_CLOUD_NAME)) console.warn(`${name} is not set: ${what} won't work.`);
  }
}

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
  // Sign-in with Google: every OAuth client ID whose tokens we accept (web, iOS, Android), comma-separated
  googleClientIds: (process.env.GOOGLE_CLIENT_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  // Sign in with Apple: the app's bundle ID (and a Services ID if the website gets it later)
  appleClientIds: (process.env.APPLE_CLIENT_IDS ?? "com.qup.dating").split(",").map((s) => s.trim()).filter(Boolean),
  // Sign in with Apple key (developer.apple.com → Keys → Sign in with Apple), for revoking on account deletion.
  // privateKey is the .p8 file's text; "\n" in one line also works.
  appleKey: {
    teamId: process.env.APPLE_TEAM_ID ?? "",
    keyId: process.env.APPLE_KEY_ID ?? "",
    privateKey: process.env.APPLE_PRIVATE_KEY ?? "",
  },
  // Video calls through LiveKit (cloud.livekit.io → project → Settings → Keys). Without them, there's no call button.
  livekit: {
    url: process.env.LIVEKIT_URL ?? "", // wss://<project>.livekit.cloud
    apiKey: process.env.LIVEKIT_API_KEY ?? "",
    apiSecret: process.env.LIVEKIT_API_SECRET ?? "",
  },
  // Automatic checks of new profile photos (sightengine.com → API keys). Without them, photos aren't checked.
  sightengine: {
    apiUser: process.env.SIGHTENGINE_API_USER ?? "",
    apiSecret: process.env.SIGHTENGINE_API_SECRET ?? "",
  },
  // Shared with the website (same value in both): lets it pass on the visitor's IP. See lib/clientIp.js.
  proxySecret: process.env.PROXY_SECRET ?? "",
  // A header the host sets to the visitor's IP. DigitalOcean App Platform: do-connecting-ip
  clientIpHeader: process.env.CLIENT_IP_HEADER ?? "",
};
