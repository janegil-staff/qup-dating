// apps/api/src/lib/appleTokens.js
// Sign in with Apple: when someone deletes their account, Apple requires us to revoke their token, which takes
// Apple off our access to their Apple ID. At sign-in the app sends a one-time authorization code; we swap it
// for a refresh token (stored encrypted), and on deletion we revoke that token.
// Needs a "Sign in with Apple" key from the Apple Developer account: APPLE_TEAM_ID, APPLE_KEY_ID and
// APPLE_PRIVATE_KEY (the .p8 file's text). Without them this stays off and sign-in works as before.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { importPKCS8, SignJWT } from "jose";

const APPLE = "https://appleid.apple.com";

export const appleKeyConfigured = (cfg) => Boolean(cfg?.teamId && cfg?.keyId && cfg?.privateKey);

/** The client_secret Apple wants: a short JWT signed with our .p8 key (ES256). */
export async function appleClientSecret({ teamId, keyId, privateKey, clientId }, now = Date.now()) {
  const key = await importPKCS8(privateKey.replace(/\\n/g, "\n"), "ES256");
  const iat = Math.floor(now / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: keyId })
    .setIssuer(teamId)
    .setSubject(clientId)
    .setAudience(APPLE)
    .setIssuedAt(iat)
    .setExpirationTime(iat + 5 * 60)
    .sign(key);
}

const form = (fields) => new URLSearchParams(Object.fromEntries(Object.entries(fields).filter(([, v]) => v != null)));

/** The refresh token for a one-time authorization code (valid 5 minutes, single use), or null. Never throws. */
export async function exchangeAppleCode(code, cfg, { fetchImpl = fetch, log = console } = {}) {
  if (!code || !appleKeyConfigured(cfg)) return null;
  try {
    const res = await fetchImpl(`${APPLE}/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form({ client_id: cfg.clientId, client_secret: await appleClientSecret(cfg), code, grant_type: "authorization_code" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.refresh_token) {
      log.error(`Apple token exchange failed: ${res.status} ${data.error ?? ""}`);
      return null;
    }
    return data.refresh_token;
  } catch (err) {
    log.error(`Apple token exchange failed: ${err.message}`);
    return null;
  }
}

/** Revokes the token at Apple. true when Apple accepted it. Never throws: deleting the account goes on anyway. */
export async function revokeAppleToken(refreshToken, cfg, { fetchImpl = fetch, log = console } = {}) {
  if (!refreshToken || !appleKeyConfigured(cfg)) return false;
  try {
    const res = await fetchImpl(`${APPLE}/auth/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form({ client_id: cfg.clientId, client_secret: await appleClientSecret(cfg), token: refreshToken, token_type_hint: "refresh_token" }),
    });
    if (!res.ok) log.error(`Apple token revoke failed: ${res.status}`);
    return res.ok;
  } catch (err) {
    log.error(`Apple token revoke failed: ${err.message}`);
    return false;
  }
}

// The refresh token is stored encrypted (AES-256-GCM, key from the server secret), so a database dump alone
// can't be used against people's Apple IDs.
const keyFrom = (secret) => createHash("sha256").update(`apple-token:${secret}`).digest();

export function sealToken(token, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

export function openToken(sealed, secret) {
  try {
    const [iv, tag, data] = String(sealed).split(".").map((s) => Buffer.from(s, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
