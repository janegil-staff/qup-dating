// apps/api/src/lib/accountRemoval.js
// Removing an account and everything that belongs to it: used when people delete their own account and when an
// admin deletes one. Reports about the person stay (they show "Deleted account").
import { v2 as cloudinary } from "cloudinary";
import { User } from "../models/User.js";
import { Like } from "../models/Like.js";
import { Match } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { Block } from "../models/Block.js";
import { Call } from "../models/Call.js";
import { env } from "../config/env.js";
import { deleteUserData } from "./account.js";
import { ownsPublicId } from "./photos.js";
import { chatFolder } from "./chatMedia.js";
import { cloudinaryConfigured } from "./seedPhotos.js";
import { disconnectUser, emitToUser } from "./realtime.js";
import { SELFIE_TYPE, verifyFolder } from "./verification.js";
import { openToken, revokeAppleToken } from "./appleTokens.js";

/** `user` is the full document, loaded with +appleRefreshToken. */
export async function removeAccount(user) {
  // Sign in with Apple: take back our access to their Apple ID (App Store rule). Best effort: deletion goes on.
  if (user.appleRefreshToken) await revokeAppleToken(openToken(user.appleRefreshToken, env.jwtSecret), { ...env.appleKey, clientId: env.appleClientIds[0] });

  const uploaded = (user.photos ?? []).map((p) => p.publicId).filter((id) => id && ownsPublicId(user._id, id));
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
}
