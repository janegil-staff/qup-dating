// apps/api/src/lib/chat.js
// Database helpers shared by the REST controllers and the real-time server.
import mongoose from "mongoose";
import { Match } from "../models/Match.js";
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
  const matches = await Match.find({ users: userId, endedAt: null }, { users: 1 }).lean();
  return matches.map((m) => otherOf(m.users, userId));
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
 * build(t) returns { title, body, data }.
 */
export async function pushTo(userId, build) {
  if (isOnline(userId)) return; // they see it live in the app
  const user = await User.findById(userId).select("+pushTokens locale");
  if (!user?.pushTokens?.length) return;
  const dead = await sendPush(user.pushTokens, build(tFor(user.locale)));
  if (dead.length) await User.updateOne({ _id: userId }, { $pull: { pushTokens: { $in: dead } } });
}
