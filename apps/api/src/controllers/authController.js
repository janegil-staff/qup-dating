// apps/api/src/controllers/authController.js
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { HttpError } from "../lib/HttpError.js";
import { defaultInterestedIn } from "@qup-dating/shared/schemas";
import { privateProfile } from "../lib/serialize.js";
import { SESSION_COOKIE, readSignupToken, sessionCookieOptions, signSignupToken, signToken } from "../lib/token.js";
import { SOCIAL_PROVIDERS, verifyIdToken } from "../lib/socialAuth.js";
import { env } from "../config/env.js";
import { tFor } from "../lib/i18n.js";
import { sendMail } from "../lib/mail.js";
import { hashToken, newResetToken, resetEmail, resetLink } from "../lib/passwordReset.js";
import { checkCode, codeEmail, newEmailCode } from "../lib/emailCode.js";
import { exchangeAppleCode, sealToken } from "../lib/appleTokens.js";

// The website gets an httpOnly cookie; the app stores the token from the response body.
function signIn(res, user, status = 200) {
  const token = signToken(user._id, user.sessionVersion ?? 0);
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions);
  res.status(status).json({ token, user: privateProfile(user) });
}

// POST /api/auth/register
export async function register(req, res) {
  const { name, email, password, birthDate, gender, locale } = req.body;
  if (await User.exists({ email })) throw new HttpError(409, "errors.emailTaken");

  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    // The email isn't confirmed until they type the code we email (optional, earns a badge; see verifyEmail)
    user = await User.create({
      name,
      email,
      passwordHash,
      birthDate: new Date(`${birthDate}T00:00:00Z`),
      gender,
      interestedIn: defaultInterestedIn(gender), // changeable in settings
      locale,
      emailVerified: false,
      onboarded: false, // the apps show the guided setup first
    });
  } catch (err) {
    if (err?.code === 11000) throw new HttpError(409, "errors.emailTaken");
    throw err;
  }
  signIn(res, user, 201);
  sendEmailCode(user).catch((err) => console.error("Email code failed:", err));
}

/** A new code for this account (replacing any older one), emailed in their language. */
async function sendEmailCode(user) {
  const { code, hash, expires } = newEmailCode(user._id);
  await User.updateOne({ _id: user._id }, { $set: { emailCodeHash: hash, emailCodeExpires: expires, emailCodeAttempts: 0 } });
  await sendMail({ to: user.email, ...codeEmail(tFor(user.locale), { name: user.name, code, locale: user.locale }) });
}

// POST /api/auth/verify-email — { code }. Confirms the email address; answers with the updated user.
export async function verifyEmail(req, res) {
  if (req.user.emailVerified !== false) return res.json({ user: privateProfile(req.user) });
  const user = await User.findById(req.user._id).select("+emailCodeHash +emailCodeExpires +emailCodeAttempts");
  const result = checkCode({ hash: user.emailCodeHash, expires: user.emailCodeExpires, attempts: user.emailCodeAttempts }, user._id, req.body.code);
  if (result === "wrong") {
    await User.updateOne({ _id: user._id }, { $inc: { emailCodeAttempts: 1 } });
    throw new HttpError(400, "errors.codeWrong");
  }
  if (result === "expired") throw new HttpError(400, "errors.codeExpired");

  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: { emailVerified: true, lastActiveAt: new Date() }, $unset: { emailCodeHash: 1, emailCodeExpires: 1, emailCodeAttempts: 1 } },
    { returnDocument: "after" }
  );
  res.json({ user: privateProfile(updated) });
}

// POST /api/auth/resend-code — a new code by email (rate limited). 204 also when already confirmed.
export async function resendCode(req, res) {
  res.status(204).end();
  if (req.user.emailVerified === false) sendEmailCode(req.user).catch((err) => console.error("Email code failed:", err));
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+passwordHash");
  const ok = user?.passwordHash && (await bcrypt.compare(password, user.passwordHash)); // Google/Apple accounts have none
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
      // The link came by email, so the address is theirs too
      $set: { passwordHash: await bcrypt.hash(password, 12), passwordSet: true, emailVerified: true, lastActiveAt: new Date() },
      $unset: { resetTokenHash: 1, resetTokenExpires: 1 },
      $inc: { sessionVersion: 1 },
    },
    { returnDocument: "after" }
  );
  if (!user) throw new HttpError(400, "errors.resetExpired");
  signIn(res, user);
}

/**
 * Which account a Google/Apple identity belongs to: the one already linked to it, or else the account with the
 * same email, but only when Google/Apple confirmed that email (otherwise anyone could take over an account).
 */
export async function findSocialUser(UserModel, provider, identity) {
  const field = SOCIAL_PROVIDERS[provider].field;
  const linked = await UserModel.findOne({ [field]: identity.sub });
  if (linked) return linked;
  if (!identity.email || !identity.emailVerified) return null;
  const byEmail = await UserModel.findOne({ email: identity.email });
  if (byEmail) byEmail[field] = identity.sub; // linked from now on
  return byEmail;
}

// POST /api/auth/social — { provider, idToken, name? }
// Signs in, or (new person) answers { needsProfile } so the client can ask for the birth date.
export async function social(req, res) {
  const { provider, idToken, name } = req.body;
  const audience = provider === "google" ? env.googleClientIds : env.appleClientIds;
  if (!audience.length) throw new HttpError(503, "errors.socialFailed");

  let identity;
  try {
    identity = await verifyIdToken(provider, idToken, { audience });
  } catch {
    throw new HttpError(401, "errors.socialFailed");
  }

  // Apple: a token we can revoke when they delete their account (App Store rule). Only with the Apple key set.
  const appleRefresh = provider === "apple" ? await exchangeAppleCode(req.body.authorizationCode, { ...env.appleKey, clientId: env.appleClientIds[0] }) : null;
  const appleToken = appleRefresh ? sealToken(appleRefresh, env.jwtSecret) : undefined;

  const user = await findSocialUser(User, provider, identity);
  if (user) {
    if (user.bannedAt) throw new HttpError(403, "errors.banned");
    user.lastActiveAt = new Date();
    if (appleToken) user.appleRefreshToken = appleToken;
    await user.save();
    return signIn(res, user);
  }
  // Every account needs an email (password reset, and to link later sign-ins)
  if (!identity.email) throw new HttpError(400, "errors.socialFailed");
  res.json({ needsProfile: true, signupToken: signSignupToken({ provider, ...identity, appleToken }), name: name || identity.name || "", email: identity.email });
}

/**
 * The name for a new Google/Apple account. Apple only shares it the first time someone uses the app, and we may not
 * ask for it again (App Review, guideline 4), so an Apple account without one starts with a neutral name in their
 * language. They can change it on their profile. Returns null when a name is missing and we may ask for it.
 */
export const socialName = (provider, name, locale) => name || (provider === "apple" ? tFor(locale)("auth.nameFallback") : null);

// POST /api/auth/social/complete — { signupToken, name?, birthDate, gender, locale }
export async function socialComplete(req, res) {
  const claims = readSignupToken(req.body.signupToken);
  if (!claims || !SOCIAL_PROVIDERS[claims.provider]) throw new HttpError(400, "errors.signupExpired");
  const field = SOCIAL_PROVIDERS[claims.provider].field;

  // Tapped twice, or finished on another device: just sign in
  const existing = await User.findOne({ [field]: claims.sub });
  if (existing) {
    if (existing.bannedAt) throw new HttpError(403, "errors.banned");
    return signIn(res, existing);
  }
  if (await User.exists({ email: claims.email })) throw new HttpError(409, "errors.emailTaken");

  const { birthDate, gender, locale } = req.body;
  const name = socialName(claims.provider, req.body.name, locale);
  if (!name) throw new HttpError(400, "errors.required");
  try {
    const user = await User.create({
      name,
      email: claims.email,
      birthDate: new Date(`${birthDate}T00:00:00Z`),
      gender,
      interestedIn: defaultInterestedIn(gender), // changeable in settings
      locale,
      passwordSet: false,
      onboarded: false, // the apps show the guided setup first
      [field]: claims.sub,
      ...(claims.appleToken ? { appleRefreshToken: claims.appleToken } : {}),
    });
    signIn(res, user, 201);
  } catch (err) {
    if (err?.code === 11000) throw new HttpError(409, "errors.emailTaken");
    throw err;
  }
}
