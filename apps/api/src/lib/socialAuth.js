// apps/api/src/lib/socialAuth.js
// "Continue with Google" and "Sign in with Apple". The website or app gets an ID token (a signed JWT) from
// Google or Apple and sends it here; we check its signature against their public keys, that it was made for
// our app (audience) and that it hasn't expired. Keys are passed in for tests.
import { createRemoteJWKSet, jwtVerify } from "jose";

export const SOCIAL_PROVIDERS = {
  google: { issuer: ["https://accounts.google.com", "accounts.google.com"], jwks: "https://www.googleapis.com/oauth2/v3/certs", field: "googleId" },
  apple: { issuer: "https://appleid.apple.com", jwks: "https://appleid.apple.com/auth/keys", field: "appleId" },
};

const remoteKeys = {};
const keysFor = (provider) => (remoteKeys[provider] ??= createRemoteJWKSet(new URL(SOCIAL_PROVIDERS[provider].jwks)));

/** Who the token is about: { sub, email, emailVerified, name }. Throws if the token isn't valid for us. */
export async function verifyIdToken(provider, idToken, { audience, keys = keysFor(provider), currentDate } = {}) {
  const { payload } = await jwtVerify(idToken, keys, { issuer: SOCIAL_PROVIDERS[provider].issuer, audience, currentDate });
  if (!payload.sub) throw new Error("No subject");
  return {
    sub: String(payload.sub),
    email: typeof payload.email === "string" ? payload.email.trim().toLowerCase() : null,
    // Google sends true, Apple sends "true"
    emailVerified: payload.email_verified === true || payload.email_verified === "true",
    name: typeof payload.given_name === "string" ? payload.given_name : typeof payload.name === "string" ? payload.name.split(" ")[0] : null,
  };
}
