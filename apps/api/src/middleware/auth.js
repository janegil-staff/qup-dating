// apps/api/src/middleware/auth.js
// Accepts the httpOnly cookie (website) or "Authorization: Bearer <token>" (app).
import { User } from "../models/User.js";
import { HttpError } from "../lib/HttpError.js";
import { SESSION_COOKIE, readToken } from "../lib/token.js";

/** Signed in. Confirming the email is optional (it earns a badge), so it isn't checked here. */
export async function requireAuth(req, res, next) {
  const header = req.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : req.cookies?.[SESSION_COOKIE];
  const session = token ? readToken(token) : null;
  if (!session) throw new HttpError(401, "errors.generic");

  const user = await User.findById(session.userId);
  if (!user || session.version !== (user.sessionVersion ?? 0)) throw new HttpError(401, "errors.generic"); // gone, or signed out by a password reset
  if (user.bannedAt) throw new HttpError(403, "errors.banned");

  req.user = user;
  next();
}

/** The same as requireAuth (kept for routes that name it). */
export const requireSession = requireAuth;

/** After requireAuth: only admins (role "admin", set with npm run admin). */
export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") throw new HttpError(403, "errors.generic");
  next();
}
