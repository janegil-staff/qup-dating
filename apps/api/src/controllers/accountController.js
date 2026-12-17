// apps/api/src/controllers/accountController.js
import bcrypt from "bcryptjs";
import { v2 as cloudinary } from "cloudinary";
import { User } from "../models/User.js";
import { Like } from "../models/Like.js";
import { Match } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { Block } from "../models/Block.js";
import { HttpError } from "../lib/HttpError.js";
import { env } from "../config/env.js";
import { deleteUserData } from "../lib/account.js";
import { ownsPublicId } from "../lib/photos.js";
import { chatFolder } from "../lib/chatMedia.js";
import { cloudinaryConfigured } from "../lib/seedPhotos.js";
import { disconnectUser, emitToUser } from "../lib/realtime.js";
import { SESSION_COOKIE, sessionCookieOptions } from "../lib/token.js";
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
  const { peers, matchIds } = await deleteUserData({ User, Like, Match, Message, Block }, user._id);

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
