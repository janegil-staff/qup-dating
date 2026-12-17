// apps/api/src/middleware/auth.js
// Accepts the httpOnly cookie (website) or "Authorization: Bearer <token>" (app).
import { User } from "../models/User.js";
import { HttpError } from "../lib/HttpError.js";
import { SESSION_COOKIE, verifyToken } from "../lib/token.js";

export async function requireAuth(req, res, next) {
  const header = req.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : req.cookies?.[SESSION_COOKIE];
  const userId = token ? verifyToken(token) : null;
  if (!userId) throw new HttpError(401, "errors.generic");

  const user = await User.findById(userId);
  if (!user) throw new HttpError(401, "errors.generic");
  if (user.bannedAt) throw new HttpError(403, "errors.banned");

  req.user = user;
  next();
}

/** After requireAuth: only admins (role "admin", set with npm run admin). */
export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") throw new HttpError(403, "errors.generic");
  next();
}
