// apps/api/src/controllers/matchController.js
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { Match } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { HttpError } from "../lib/HttpError.js";
import { publicProfile } from "../lib/serialize.js";
import { emitToUser, isOnline } from "../lib/realtime.js";
import { markRead, pushTo, unreadFor } from "../lib/chat.js";
import { preview } from "../lib/push.js";
import { canDelete, chatPhotoUrl, erased, isKlipyUrl, ownsChatPhoto, reactionsFor, signChatUpload } from "../lib/chatMedia.js";
import { cloudinaryConfigured } from "../lib/seedPhotos.js";
import { callsConfigured, callsUnlocked } from "../lib/calls.js";
import { isSensitive } from "../lib/photoCheck.js";

async function findMyMatch(req, populate = false) {
  let q = Match.findOne({ _id: req.params.id, users: req.user._id, endedAt: null });
  if (populate) q = q.populate("users");
  const match = await q;
  if (!match) throw new HttpError(404, "errors.generic");
  return match;
}

const otherUser = (match, myId) => match.users.find((u) => String(u._id ?? u) !== String(myId));

const toMessage = (m, myId) => (m.deletedAt ? deletedMessage(m, myId) : {
  id: String(m._id),
  kind: m.kind ?? "text",
  text: m.text ?? "",
  media: m.media?.url ? { url: m.media.url, width: m.media.width, height: m.media.height, sensitive: Boolean(m.media.sensitive) } : null,
  call: m.kind === "call" && m.call ? { status: m.call.status, seconds: m.call.seconds ?? 0 } : null,
  quote: m.kind === "reply" && m.quote ? { prompt: m.quote.prompt ?? null, answer: m.quote.answer ?? null, photo: m.quote.photo ?? null } : null,
  reactions: reactionsFor(m.reactions, myId),
  mine: String(m.from) === String(myId),
  createdAt: m.createdAt,
});

/** A deleted message: only that there was one, from whom and when ("Message deleted"). */
const deletedMessage = (m, myId) => ({
  id: String(m._id),
  kind: m.kind ?? "text",
  deleted: true,
  text: "",
  media: null,
  call: null,
  quote: null,
  reactions: [],
  mine: String(m.from) === String(myId),
  createdAt: m.createdAt,
});

/** What a chat list or notification shows for a message: the text, or "📷 Photo" / "GIF". */
const summary = (kind, text, t) => (kind === "call" ? `📹 ${t("call.title")}` : kind === "photo" ? `📷 ${t("chat.photo")}` : kind === "gif" ? "GIF" : kind === "reply" && !text ? "❤️" : preview(text));

const personWithPresence = (user) => ({ ...publicProfile(user), online: user.showActive !== false && isOnline(user._id) });

// GET /api/matches — new matches and conversations, newest activity first
export async function listMatches(req, res) {
  const me = req.user._id;
  const matches = await Match.find({ users: me, endedAt: null }).sort({ lastMessageAt: -1, createdAt: -1 }).populate("users");

  const items = await Promise.all(
    matches.map(async (m) => {
      const other = otherUser(m, me);
      if (!other?.name) return null;
      const readAt = m.lastReadAt?.get(String(me)) ?? new Date(0);
      const unread = m.lastMessage?.createdAt > readAt ? await Message.countDocuments({ match: m._id, from: { $ne: me }, createdAt: { $gt: readAt }, deletedAt: null }) : 0;
      return {
        id: String(m._id),
        person: personWithPresence(other),
        lastMessage: m.lastMessage?.createdAt
          ? { text: m.lastMessage.text ?? "", kind: m.lastMessage.kind ?? "text", mine: String(m.lastMessage.from) === String(me), createdAt: m.lastMessage.createdAt }
          : null,
        unread,
        createdAt: m.createdAt,
        lastMessageAt: m.lastMessageAt,
      };
    })
  );
  res.json({ matches: items.filter(Boolean) });
}

// GET /api/matches/:id/messages?after=ISO — also who you're talking to, when they last read the chat, and whether you can video call
export async function listMessages(req, res) {
  const match = await findMyMatch(req, true);
  const other = otherUser(match, req.user._id);
  const query = { match: match._id };
  const after = req.query.after ? new Date(String(req.query.after)) : null;
  if (after && !Number.isNaN(after.getTime())) query.createdAt = { $gt: after };

  const [messages, unlocked] = await Promise.all([Message.find(query).sort({ createdAt: 1 }).limit(300).lean(), callsUnlocked(Message, match._id, req.user._id, other._id)]);
  res.json({
    person: personWithPresence(other),
    // Video calls: whether the server has them, whether both allow them, and whether both have written yet
    calls: { available: callsConfigured(), allowed: req.user.allowCalls !== false && other.allowCalls !== false, unlocked },
    otherReadAt: match.lastReadAt?.get(String(other._id)) ?? null,
    messages: messages.map((m) => toMessage(m, req.user._id)),
  });
}

/** Checks a GIF or uploaded photo and turns it into what the message stores. */
async function mediaFor(body, match, me) {
  if (body.gif) {
    if (!isKlipyUrl(body.gif.url)) throw new HttpError(400, "errors.generic");
    return { kind: "gif", media: { url: body.gif.url, width: body.gif.width, height: body.gif.height } };
  }
  if (body.photo) {
    if (!ownsChatPhoto(match._id, me._id, body.photo) || !cloudinaryConfigured()) throw new HttpError(403, "errors.photoUpload");
    let resource;
    try {
      resource = await cloudinary.api.resource(body.photo, { resource_type: "image" });
    } catch {
      throw new HttpError(400, "errors.photoUpload");
    }
    const url = chatPhotoUrl(cloudinary, body.photo, resource.version);
    const sensitive = await isSensitive(url); // may contain nudity: blurred for the other person until they tap it
    return { kind: "photo", media: { url, width: resource.width, height: resource.height, publicId: body.photo, ...(sensitive && { sensitive: true }) } };
  }
  return { kind: "text", text: body.text };
}

// POST /api/matches/:id/messages — { text } | { gif } | { photo }; delivered live, or as a push notification
export async function sendMessage(req, res) {
  const match = await findMyMatch(req);
  const me = req.user;
  const otherId = String(otherUser(match, me._id));
  const message = await Message.create({ match: match._id, from: me._id, ...(await mediaFor(req.body, match, me)) });

  match.lastMessageAt = message.createdAt;
  match.lastMessage = { text: message.text, kind: message.kind, from: me._id, createdAt: message.createdAt };
  match.lastReadAt.set(String(me._id), message.createdAt);
  await match.save();

  const matchId = String(match._id);
  emitToUser(otherId, "message:new", { matchId, message: toMessage(message, otherId) });
  emitToUser(String(me._id), "message:new", { matchId, message: toMessage(message, me._id) }); // your other devices
  // The push also sets the number on the app icon: everything they haven't read
  if (!isOnline(otherId)) {
    unreadFor(otherId)
      .then(({ messages }) => pushTo(otherId, (t) => ({ title: me.name, body: summary(message.kind, message.text, t), badge: messages, data: { url: `/chat/${matchId}`, matchId } }), "messages"))
      .catch(() => {});
  }

  res.status(201).json({ message: toMessage(message, me._id) });
}

// POST /api/matches/:id/read — the other person sees "Seen"
export async function readMatch(req, res) {
  const match = await findMyMatch(req);
  const at = await markRead(match._id, req.user._id);
  emitToUser(String(otherUser(match, req.user._id)), "read", { matchId: String(match._id), userId: String(req.user._id), at });
  emitToUser(String(req.user._id), "unread:changed", {}); // the Matches badge on all your devices
  res.json({ at });
}

// GET /api/matches/unread — { messages, chats } you haven't read, for the badge on Matches
export async function unreadCount(req, res) {
  res.json(await unreadFor(req.user._id));
}

// POST /api/matches/:id/photo-sign — permission to upload one photo to this chat
export async function chatPhotoSign(req, res) {
  if (!cloudinaryConfigured()) throw new HttpError(503, "errors.photoUpload");
  const match = await findMyMatch(req);
  res.json(signChatUpload(cloudinary, match._id, req.user._id));
}

// POST /api/matches/:id/messages/:messageId/reaction — { emoji } sets your reaction, { emoji: null } removes it
export async function react(req, res) {
  const match = await findMyMatch(req);
  if (!mongoose.isValidObjectId(req.params.messageId)) throw new HttpError(404, "errors.generic");
  const message = await Message.findOne({ _id: req.params.messageId, match: match._id, deletedAt: null });
  if (!message) throw new HttpError(404, "errors.generic");

  const me = String(req.user._id);
  message.reactions = message.reactions.filter((r) => String(r.user) !== me);
  if (req.body.emoji) message.reactions.push({ user: req.user._id, emoji: req.body.emoji });
  await message.save();

  const matchId = String(match._id);
  for (const userId of match.users.map(String)) {
    emitToUser(userId, "message:reaction", { matchId, messageId: String(message._id), reactions: reactionsFor(message.reactions, userId) });
  }
  res.json({ reactions: reactionsFor(message.reactions, me) });
}

// DELETE /api/matches/:id/messages/:messageId — the sender deletes it for both. The text, photo or GIF is erased at
// once (an uploaded photo from Cloudinary too); both see "Message deleted" in its place.
export async function deleteMessage(req, res) {
  const match = await findMyMatch(req);
  if (!mongoose.isValidObjectId(req.params.messageId)) throw new HttpError(404, "errors.generic");
  const message = await Message.findOne({ _id: req.params.messageId, match: match._id });
  if (!message) throw new HttpError(404, "errors.generic");
  if (message.deletedAt) return res.status(204).end(); // tapped twice, or deleted on another device
  if (!canDelete(message, req.user._id)) throw new HttpError(403, "errors.generic");

  const photo = message.kind === "photo" ? message.media?.publicId : null;
  message.set({ ...erased(), deletedAt: new Date() });
  await message.save();
  if (photo && ownsChatPhoto(match._id, req.user._id, photo) && cloudinaryConfigured()) {
    cloudinary.uploader.destroy(photo, { invalidate: true }).catch(() => {});
  }

  // The chat list shows "Message deleted" when it was the last one
  if (match.lastMessage?.createdAt && +match.lastMessage.createdAt === +message.createdAt && String(match.lastMessage.from) === String(message.from)) {
    match.set({ "lastMessage.text": "", "lastMessage.kind": "deleted" });
    await match.save();
  }

  const matchId = String(match._id);
  for (const userId of match.users.map(String)) emitToUser(userId, "message:deleted", { matchId, messageId: String(message._id) });
  emitToUser(String(otherUser(match, req.user._id)), "unread:changed", {}); // if they hadn't read it, it no longer counts
  res.status(204).end();
}

// POST /api/matches/:id/unmatch — ends the match for both, without blocking. The chat disappears for both;
// they don't show up in each other's Discover again (their likes stay decided).
export async function unmatch(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, "errors.generic");
  const match = await Match.findOneAndUpdate({ _id: req.params.id, users: req.user._id, endedAt: null }, { $set: { endedAt: new Date() } });
  if (!match) throw new HttpError(404, "errors.generic");
  const other = match.users.map(String).find((u) => u !== String(req.user._id));
  if (other) emitToUser(other, "match:ended", { matchId: String(match._id) });
  emitToUser(String(req.user._id), "unread:changed", {}); // an unread chat may have gone
  res.status(204).end();
}
