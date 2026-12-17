// apps/api/src/controllers/authController.js
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { HttpError } from "../lib/HttpError.js";
import { privateProfile } from "../lib/serialize.js";
import { SESSION_COOKIE, sessionCookieOptions, signToken } from "../lib/token.js";

// The website gets an httpOnly cookie; the app stores the token from the response body.
function signIn(res, user, status = 200) {
  const token = signToken(user._id);
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions);
  res.status(status).json({ token, user: privateProfile(user) });
}

// POST /api/auth/register
export async function register(req, res) {
  const { name, email, password, birthDate, locale } = req.body;
  if (await User.exists({ email })) throw new HttpError(409, "errors.emailTaken");

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await User.create({ name, email, passwordHash, birthDate: new Date(`${birthDate}T00:00:00Z`), locale });
    signIn(res, user, 201);
  } catch (err) {
    if (err?.code === 11000) throw new HttpError(409, "errors.emailTaken");
    throw err;
  }
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+passwordHash");
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new HttpError(401, "errors.wrongLogin");
  if (user.bannedAt) throw new HttpError(403, "errors.banned");

  user.lastActiveAt = new Date();
  await user.save();
  signIn(res, user);
}

// POST /api/auth/logout
export function logout(req, res) {
  res.clearCookie(SESSION_COOKIE, { ...sessionCookieOptions, maxAge: undefined });
  res.status(204).end();
}

// GET /api/auth/me
export function me(req, res) {
  res.json({ user: privateProfile(req.user) });
}
