// apps/api/src/controllers/likeController.js
import mongoose from "mongoose";
import { Like } from "../models/Like.js";
import { Match, pairKeyOf } from "../models/Match.js";
import { Block } from "../models/Block.js";
import { User } from "../models/User.js";
import { HttpError } from "../lib/HttpError.js";
import { publicProfile } from "../lib/serialize.js";
import { emitToUser } from "../lib/realtime.js";
import { pushTo } from "../lib/chat.js";
import { Message } from "../models/Message.js";
import { DAY_MS, LIKES, kmBetween, openingMessages, quoteFor, sortReceived, superLikesLeft } from "../lib/likes.js";
import { HAS_VISIBLE_PHOTO } from "../lib/photoCheck.js";

/** How many super likes this user sent in the last 24 hours. */
export const superLikesUsed = (userId) => Like.countDocuments({ from: userId, action: "superlike", updatedAt: { $gte: new Date(Date.now() - DAY_MS) } });

// POST /api/likes — { to, action: "like" | "superlike" | "pass", about?: { prompt } | { photo }, comment? }
export async function decide(req, res) {
  const me = req.user;
  const { to, action, about, comment } = req.body;
  if (String(me._id) === to) throw new HttpError(400, "errors.generic");

  const other = await User.findById(to);
  const blocked = await Block.exists({ $or: [{ from: me._id, to }, { from: to, to: me._id }] });
  if (!other || other.bannedAt || blocked) throw new HttpError(404, "errors.generic");

  let used = null;
  if (action === "superlike") {
    const already = await Like.exists({ from: me._id, to, action: "superlike" });
    used = await superLikesUsed(me._id);
    if (!already && superLikesLeft(used) === 0) throw new HttpError(429, "errors.superLikeLimit");
    if (!already) used += 1;
  }

  const quote = quoteFor(other, about);
  if (about && !quote) throw new HttpError(400, "errors.generic"); // that prompt or photo is gone

  const extra = { quote: quote ?? undefined, comment: comment || undefined };
  const unset = Object.fromEntries(Object.entries(extra).filter(([, v]) => v === undefined).map(([k]) => [k, 1]));
  await Like.updateOne(
    { from: me._id, to },
    { $set: { action, ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined)) }, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
    { upsert: true }
  );
  const left = used == null ? undefined : superLikesLeft(used);

  if (action === "pass") return res.json({ matched: false });

  const likedBack = await Like.exists({ from: to, to: me._id, action: { $in: LIKES } });
  if (!likedBack) {
    emitToUser(String(other._id), "like:new", { superLike: action === "superlike" }); // updates their Likes badge
    if (action === "superlike") {
      // They should know: it moves you to the top of their Likes You
      pushTo(String(other._id), (t) => ({
        title: `⭐ ${t("swipe.superLike")}`,
        body: t("swipe.superLikedYou", { name: me.name }),
        data: { url: "/likes" },
      }), "likes").catch(() => {});
    }
    return res.json({ matched: false, superLikesLeft: left });
  }

  const pairKey = pairKeyOf(me._id, to);
  const existing = await Match.findOne({ pairKey });
  const match =
    existing ??
    (await Match.create({ pairKey, users: [me._id, other._id].sort((a, b) => String(a).localeCompare(String(b))) }));

  if (!existing) {
    // Comments on prompts and photos become the first messages of the chat
    const likes = await Like.find({ $or: [{ from: me._id, to }, { from: to, to: me._id }] }).lean();
    const opening = openingMessages(likes, match._id);
    if (opening.length) {
      await Message.insertMany(opening, { timestamps: false });
      const last = opening.at(-1);
      match.lastMessageAt = last.createdAt;
      match.lastMessage = { text: last.text, kind: "reply", from: last.from, createdAt: last.createdAt };
      await match.save();
    }

    // The other person learns about it right away: live in the app, or as a push notification
    const matchId = String(match._id);
    emitToUser(String(other._id), "match:new", { matchId, person: publicProfile(me), me: publicProfile(other) });
    pushTo(String(other._id), (t) => ({
      title: `${t("swipe.itsAMatch")} 💕`,
      body: t("swipe.matchWith", { name: me.name }),
      data: { url: `/chat/${matchId}`, matchId },
    }), "matches").catch(() => {});
  }

  res.json({ matched: true, matchId: String(match._id), person: publicProfile(other), me: publicProfile(me), superLikesLeft: left });
}

// DELETE /api/likes/:userId — undo your last swipe, so the person comes back. Not once it became a match.
export async function undo(req, res) {
  const to = req.params.userId;
  if (!mongoose.isValidObjectId(to)) throw new HttpError(404, "errors.generic");
  if (await Match.exists({ pairKey: pairKeyOf(req.user._id, to) })) throw new HttpError(409, "errors.generic");
  await Like.deleteOne({ from: req.user._id, to });
  res.status(204).end();
}

// GET /api/likes/received — Likes You: people who liked you and are waiting for your answer
export async function received(req, res) {
  const me = req.user;
  const [likes, decided, blocked, blockedBy] = await Promise.all([
    Like.find({ to: me._id, action: { $in: LIKES } }).lean(),
    Like.find({ from: me._id }).distinct("to"),
    Block.find({ from: me._id }).distinct("to"),
    Block.find({ to: me._id }).distinct("from"),
  ]);
  const skip = new Set([...decided, ...blocked, ...blockedBy].map(String));
  const waiting = sortReceived(likes.filter((l) => !skip.has(String(l.from)))).slice(0, 100);

  const users = await User.find({ _id: { $in: waiting.map((l) => l.from) }, bannedAt: null, paused: { $ne: true }, ...HAS_VISIBLE_PHOTO }).lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const people = waiting
    .filter((l) => byId.has(String(l.from)))
    .map((l) => {
      const u = byId.get(String(l.from));
      return {
        ...publicProfile(u),
        distanceKm: kmBetween(me.location?.coordinates, u.location?.coordinates),
        superLike: l.action === "superlike",
        likedAt: l.updatedAt,
        quote: l.quote?.prompt || l.quote?.photo ? l.quote : null,
        comment: l.comment ?? "",
      };
    });
  res.json({ people });
}
