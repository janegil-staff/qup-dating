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

  req.user = user;
  next();
}
