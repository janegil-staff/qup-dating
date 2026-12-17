// apps/api/src/lib/token.js
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const SESSION_COOKIE = "qd_session";
const MAX_AGE_DAYS = 30;

export const signToken = (userId) => jwt.sign({ sub: String(userId) }, env.jwtSecret, { expiresIn: `${MAX_AGE_DAYS}d` });

/**
 * Short-lived token for the real-time connection. The website's session cookie belongs to the website's
 * domain, so it can't reach the API's socket directly; it fetches one of these through /api first.
 */
export const signRealtimeToken = (userId) => jwt.sign({ sub: String(userId), typ: "rt" }, env.jwtSecret, { expiresIn: "10m" });

/** The user id in a valid token, or null. Real-time tokens only count where `realtime` is true. */
export function verifyToken(token, { realtime = false } = {}) {
  try {
    const claims = jwt.verify(token, env.jwtSecret);
    if (claims.typ === "rt" && !realtime) return null;
    return claims.sub;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.isProd,
  path: "/",
  maxAge: MAX_AGE_DAYS * 24 * 60 * 60 * 1000,
};
