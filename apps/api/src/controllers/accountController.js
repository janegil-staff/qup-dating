// apps/api/src/controllers/accountController.js
import bcrypt from "bcryptjs";
import { v2 as cloudinary } from "cloudinary";
import { User } from "../models/User.js";
import { Like } from "../models/Like.js";
import { Match } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { Block } from "../models/Block.js";
import { Call } from "../models/Call.js";
import { HttpError } from "../lib/HttpError.js";
import { env } from "../config/env.js";
import { deleteUserData } from "../lib/account.js";
import { ownsPublicId } from "../lib/photos.js";
import { chatFolder } from "../lib/chatMedia.js";
import { cloudinaryConfigured } from "../lib/seedPhotos.js";
import { disconnectUser, emitToUser } from "../lib/realtime.js";
import { SESSION_COOKIE, sessionCookieOptions, signToken } from "../lib/token.js";
import { Report } from "../models/Report.js";
import { privateProfile } from "../lib/serialize.js";
import { tFor } from "../lib/i18n.js";
import { sendMail } from "../lib/mail.js";
import { checkCode, codeEmail, newEmailCode } from "../lib/emailCode.js";
import { buildExport, exportFilename } from "../lib/dataExport.js";
import { SELFIE_TYPE, verifyFolder } from "../lib/verification.js";
import { openToken, revokeAppleToken } from "../lib/appleTokens.js";

// DELETE /api/account — { password }. Required by the App Store and Google Play.
// Accounts made with Google or Apple have no password; being signed in is enough for them.
export async function deleteAccount(req, res) {
  const user = await User.findById(req.user._id).select("+passwordHash +appleRefreshToken");
  if (!user) throw new HttpError(401, "errors.wrongPassword");
  if (user.passwordHash) {
    if (!req.body.password) throw new HttpError(400, "errors.required", "password");
    if (!(await bcrypt.compare(req.body.password, user.passwordHash))) throw new HttpError(401, "errors.wrongPassword");
  }

  // Sign in with Apple: take back our access to their Apple ID (App Store rule). Best effort: deletion goes on.
  if (user.appleRefreshToken) await revokeAppleToken(openToken(user.appleRefreshToken, env.jwtSecret), { ...env.appleKey, clientId: env.appleClientIds[0] });

  const uploaded = user.photos.map((p) => p.publicId).filter((id) => id && ownsPublicId(user._id, id));
  const { peers, matchIds } = await deleteUserData({ User, Like, Match, Message, Block, Call }, user._id);

  if (cloudinaryConfigured()) {
    await Promise.all(uploaded.map((id) => cloudinary.uploader.destroy(id, { invalidate: true }).catch(() => {})));
    // Photos sent in those chats, by either person, went with the messages
    await Promise.all(matchIds.map((id) => cloudinary.api.delete_resources_by_prefix(`${chatFolder(id)}/`).catch(() => {})));
    // A verification selfie still waiting for review
    await cloudinary.api.delete_resources_by_prefix(`${verifyFolder(user._id)}/`, { type: SELFIE_TYPE }).catch(() => {});
  }
  for (const peer of peers) emitToUser(peer, "match:ended", { userId: String(user._id) });
  disconnectUser(user._id);

  res.clearCookie(SESSION_COOKIE, { ...sessionCookieOptions, maxAge: undefined });
  res.status(204).end();
}

/** A fresh session for this device after the password changed (every other session is signed out). */
function signInAgain(res, user) {
  const token = signToken(user._id, user.sessionVersion ?? 0);
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions);
  res.json({ token, user: privateProfile(user) });
}

// POST /api/account/password — { currentPassword?, newPassword }. Google/Apple accounts without a password can
// set one without the current one. Signs out every other device.
export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (user.passwordHash && !(await bcrypt.compare(req.body.currentPassword ?? "", user.passwordHash))) throw new HttpError(401, "errors.wrongPassword", "currentPassword");
  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: { passwordHash: await bcrypt.hash(req.body.newPassword, 12), passwordSet: true }, $inc: { sessionVersion: 1 } },
    { returnDocument: "after" }
  );
  signInAgain(res, updated);
}

// POST /api/account/email — { email, password? }. Sends a code to the new address; it takes over once confirmed.
export async function changeEmail(req, res) {
  const { email, password } = req.body;
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (user.passwordHash && !(await bcrypt.compare(password ?? "", user.passwordHash))) throw new HttpError(401, "errors.wrongPassword", "password");
  if (email === user.email) throw new HttpError(400, "errors.sameEmail", "email");
  if (await User.exists({ email })) throw new HttpError(409, "errors.emailTaken", "email");

  const { code, hash, expires } = newEmailCode(`${user._id}:${email}`); // the code only works for this address
  await User.updateOne({ _id: user._id }, { $set: { pendingEmail: email, emailCodeHash: hash, emailCodeExpires: expires, emailCodeAttempts: 0 } });
  res.status(204).end();
  sendMail({ to: email, ...codeEmail(tFor(user.locale), { name: user.name, code, locale: user.locale }) }).catch((err) => console.error("Email code failed:", err));
}

// POST /api/account/email/confirm — { code }. Answers with the updated user.
export async function confirmEmailChange(req, res) {
  const user = await User.findById(req.user._id).select("+pendingEmail +emailCodeHash +emailCodeExpires +emailCodeAttempts");
  if (!user.pendingEmail) throw new HttpError(400, "errors.codeExpired");
  const result = checkCode({ hash: user.emailCodeHash, expires: user.emailCodeExpires, attempts: user.emailCodeAttempts }, `${user._id}:${user.pendingEmail}`, req.body.code);
  if (result === "wrong") {
    await User.updateOne({ _id: user._id }, { $inc: { emailCodeAttempts: 1 } });
    throw new HttpError(400, "errors.codeWrong");
  }
  if (result === "expired") throw new HttpError(400, "errors.codeExpired");
  if (await User.exists({ email: user.pendingEmail, _id: { $ne: user._id } })) throw new HttpError(409, "errors.emailTaken");

  try {
    const updated = await User.findByIdAndUpdate(
      user._id,
      { $set: { email: user.pendingEmail, emailVerified: true }, $unset: { pendingEmail: 1, emailCodeHash: 1, emailCodeExpires: 1, emailCodeAttempts: 1 } },
      { returnDocument: "after" }
    );
    res.json({ user: privateProfile(updated) });
  } catch (err) {
    if (err?.code === 11000) throw new HttpError(409, "errors.emailTaken");
    throw err;
  }
}

// PUT /api/account/pause — { paused }. Paused people are left out of Discover, picks and Likes You.
export async function setPaused(req, res) {
  const updated = await User.findByIdAndUpdate(req.user._id, { $set: { paused: req.body.paused } }, { returnDocument: "after" });
  res.json({ user: privateProfile(updated) });
}

/** Everything about the signed-in person, for "Download my data". */
async function collectExport(userId) {
  const user = await User.findById(userId).lean();
  const [likesSent, likesReceived, matches, blocks, reports] = await Promise.all([
    Like.find({ from: userId }).lean(),
    Like.find({ to: userId }).lean(),
    Match.find({ users: userId }).lean(),
    Block.find({ from: userId }).lean(),
    Report.find({ from: userId }).lean(),
  ]);
  const messages = await Message.find({ match: { $in: matches.map((m) => m._id) } }).lean();
  const others = new Set([...likesSent.map((l) => l.to), ...likesReceived.map((l) => l.from), ...matches.flatMap((m) => m.users), ...blocks.map((b) => b.to), ...reports.map((r) => r.about)].map(String));
  const people = await User.find({ _id: { $in: [...others] } }, { name: 1 }).lean();
  const names = new Map(people.map((p) => [String(p._id), p.name]));
  return buildExport({ user, likesSent, likesReceived, matches, messages, blocks, reports, names });
}

// GET /api/account/export — the file, for the website
export async function downloadData(req, res) {
  const data = await collectExport(req.user._id);
  res.set("Content-Disposition", `attachment; filename="${exportFilename()}"`);
  res.set("Cache-Control", "no-store");
  res.type("application/json").send(JSON.stringify(data, null, 2));
}

// POST /api/account/export-email — the same file by email, for the app (which can't save files without a new build)
export async function emailData(req, res) {
  res.status(204).end();
  try {
    const data = await collectExport(req.user._id);
    const t = tFor(req.user.locale);
    const text = [t("email.resetHello", { name: req.user.name }), "", t("email.exportText"), "", "Qup Dating"].join("\n");
    await sendMail({
      to: req.user.email,
      subject: t("email.exportSubject"),
      text,
      attachments: [{ filename: exportFilename(), content: Buffer.from(JSON.stringify(data, null, 2)).toString("base64") }],
    });
  } catch (err) {
    console.error("Data export email failed:", err);
  }
}

// PUT /api/account/settings — { showActive?, allowCalls?, onboarded?: true, notify?: { messages?, matches?, likes? } }
export async function updateSettings(req, res) {
  const set = {};
  if (req.body.showActive !== undefined) set.showActive = req.body.showActive;
  if (req.body.allowCalls !== undefined) set.allowCalls = req.body.allowCalls;
  if (req.body.onboarded) set.onboarded = true;
  for (const [kind, on] of Object.entries(req.body.notify ?? {})) if (on !== undefined) set[`notify.${kind}`] = on;
  const updated = await User.findByIdAndUpdate(req.user._id, { $set: set }, { returnDocument: "after" });
  res.json({ user: privateProfile(updated) });
}
