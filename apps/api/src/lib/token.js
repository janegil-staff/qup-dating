// apps/api/src/lib/token.js
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const SESSION_COOKIE = "qd_session";
const MAX_AGE_DAYS = 30;

/** Session token. `version` is the user's sessionVersion: raising it (password reset) signs out every old session. */
export const signToken = (userId, version = 0) => jwt.sign({ sub: String(userId), v: version }, env.jwtSecret, { expiresIn: `${MAX_AGE_DAYS}d` });

/**
 * Short-lived token for the real-time connection. The website's session cookie belongs to the website's
 * domain, so it can't reach the API's socket directly; it fetches one of these through /api first.
 */
export const signRealtimeToken = (userId) => jwt.sign({ sub: String(userId), typ: "rt" }, env.jwtSecret, { expiresIn: "10m" });

/** Short-lived proof that Google/Apple vouched for someone who still has to finish signing up (birth date). */
// appleToken: Apple's refresh token, already encrypted (lib/appleTokens.js), kept until the account exists
export const signSignupToken = ({ provider, sub, email, appleToken }) =>
  jwt.sign({ typ: "signup", provider, sub, email, ...(appleToken ? { art: appleToken } : {}) }, env.jwtSecret, { expiresIn: "30m" });
export function readSignupToken(token) {
  try {
    const c = jwt.verify(token, env.jwtSecret);
    return c.typ === "signup" ? { provider: c.provider, sub: c.sub, email: c.email, ...(c.art ? { appleToken: c.art } : {}) } : null;
  } catch {
    return null;
  }
}

/** { userId, version } from a valid token, or null. Real-time tokens only count where `realtime` is true. */
export function readToken(token, { realtime = false } = {}) {
  try {
    const claims = jwt.verify(token, env.jwtSecret);
    if (claims.typ === "rt" && !realtime) return null;
    return { userId: claims.sub, version: claims.v ?? 0, realtime: claims.typ === "rt" };
  } catch {
    return null;
  }
}

/** The user id in a valid token, or null. */
export const verifyToken = (token, options) => readToken(token, options)?.userId ?? null;

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.isProd,
  path: "/",
  maxAge: MAX_AGE_DAYS * 24 * 60 * 60 * 1000,
};
