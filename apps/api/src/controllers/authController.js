// apps/api/src/controllers/authController.js
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { HttpError } from "../lib/HttpError.js";
import { privateProfile } from "../lib/serialize.js";
import { SESSION_COOKIE, sessionCookieOptions, signToken } from "../lib/token.js";
import { env } from "../config/env.js";
import { tFor } from "../lib/i18n.js";
import { sendMail } from "../lib/mail.js";
import { hashToken, newResetToken, resetEmail, resetLink } from "../lib/passwordReset.js";

// The website gets an httpOnly cookie; the app stores the token from the response body.
function signIn(res, user, status = 200) {
  const token = signToken(user._id, user.sessionVersion ?? 0);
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

/** Emails a reset link if the account exists. Runs after the response, so timing doesn't reveal accounts. */
async function sendResetLink(email) {
  const user = await User.findOne({ email });
  if (!user || user.bannedAt) return;
  const { token, hash, expires } = newResetToken();
  await User.updateOne({ _id: user._id }, { $set: { resetTokenHash: hash, resetTokenExpires: expires } });
  await sendMail({ to: user.email, ...resetEmail(tFor(user.locale), { name: user.name, link: resetLink(env.webUrl, token), locale: user.locale }) });
}

// POST /api/auth/forgot-password — { email }. Always 204, whether the account exists or not.
export function forgotPassword(req, res) {
  res.status(204).end();
  sendResetLink(req.body.email).catch((err) => console.error("Password reset email failed:", err));
}

// POST /api/auth/reset-password — { token, password }. The link works once; every old session is signed out.
export async function resetPassword(req, res) {
  const { token, password } = req.body;
  const user = await User.findOneAndUpdate(
    { resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() }, bannedAt: null },
    {
      $set: { passwordHash: await bcrypt.hash(password, 12), lastActiveAt: new Date() },
      $unset: { resetTokenHash: 1, resetTokenExpires: 1 },
      $inc: { sessionVersion: 1 },
    },
    { returnDocument: "after" }
  );
  if (!user) throw new HttpError(400, "errors.resetExpired");
  signIn(res, user);
}
