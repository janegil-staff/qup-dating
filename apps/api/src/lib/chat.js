// apps/api/src/lib/chat.js
// Database helpers shared by the REST controllers and the real-time server.
import mongoose from "mongoose";
import { Match } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { User } from "../models/User.js";
import { isOnline } from "./realtime.js";
import { sendPush } from "./push.js";
import { tFor } from "./i18n.js";

const otherOf = (users, userId) => String(users.find((u) => String(u) !== String(userId)));

/** The other person's id if userId is in this (active) match, else null. */
export async function otherInMatch(matchId, userId) {
  if (!mongoose.isValidObjectId(matchId)) return null;
  const match = await Match.findOne({ _id: matchId, users: userId, endedAt: null }, { users: 1 }).lean();
  return match ? otherOf(match.users, userId) : null;
}

/** Everyone userId has an active match with. */
export async function peersOf(userId) {
  // Those who turned off "Show when I'm active" aren't announced as online to anyone
  const me = await User.findById(userId, { showActive: 1 }).lean();
  if (me?.showActive === false) return [];
  const matches = await Match.find({ users: userId, endedAt: null }, { users: 1 }).lean();
  return matches.map((m) => otherOf(m.users, userId));
}

/**
 * Messages from others that userId hasn't read yet, and in how many chats (for the badge on Matches).
 * Only chats whose last message is from the other person can have any: sending marks a chat read.
 */
export async function unreadFor(userId, models = { Match, Message }) {
  const me = String(userId);
  const matches = await models.Match.find(
    { users: userId, endedAt: null, "lastMessage.createdAt": { $ne: null }, "lastMessage.from": { $ne: userId } },
    { lastReadAt: 1, lastMessage: 1 }
  ).lean();
  let messages = 0;
  let chats = 0;
  for (const m of matches) {
    const readAt = new Date(m.lastReadAt?.[me] ?? 0);
    if (!(new Date(m.lastMessage.createdAt) > readAt)) continue;
    const count = await models.Message.countDocuments({ match: m._id, from: { $ne: userId }, createdAt: { $gt: readAt }, deletedAt: null });
    if (count) {
      messages += count;
      chats += 1;
    }
  }
  return { messages, chats };
}

export async function markRead(matchId, userId) {
  const at = new Date();
  await Match.updateOne({ _id: matchId }, { $set: { [`lastReadAt.${userId}`]: at } });
  return at;
}

/** Exists, isn't banned, and (for session tokens) the session wasn't signed out by a password reset. */
export async function allowed(userId, version = null) {
  const filter = { _id: userId, bannedAt: null };
  if (version != null) filter.sessionVersion = version === 0 ? { $in: [0, null] } : version; // older accounts have no field
  return Boolean(await User.exists(filter));
}

export const touch = (userId) => User.updateOne({ _id: userId }, { $set: { lastActiveAt: new Date() } });

/**
 * Push notification to someone who isn't in the app right now, in their own language.
 * build(t) returns { title, body, data }. kind ("messages" | "matches" | "likes") follows their settings;
 * without a kind (e.g. about their verification) it always goes.
 */
export async function pushTo(userId, build, kind) {
  if (isOnline(userId)) return; // they see it live in the app
  const user = await User.findById(userId).select("+pushTokens locale notify");
  if (!user?.pushTokens?.length) return;
  if (!wantsPush(user, kind)) return;
  const dead = await sendPush(user.pushTokens, build(tFor(user.locale)));
  if (dead.length) await User.updateOne({ _id: userId }, { $pull: { pushTokens: { $in: dead } } });
}

/** Whether someone wants a push of this kind (all kinds are on until they turn one off). */
export const wantsPush = (user, kind) => !kind || user?.notify?.[kind] !== false;
