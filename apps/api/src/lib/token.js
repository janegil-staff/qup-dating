// apps/api/src/lib/token.js
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const SESSION_COOKIE = "qd_session";
const MAX_AGE_DAYS = 30;

export const signToken = (userId) => jwt.sign({ sub: String(userId) }, env.jwtSecret, { expiresIn: `${MAX_AGE_DAYS}d` });

export function verifyToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret).sub;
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
