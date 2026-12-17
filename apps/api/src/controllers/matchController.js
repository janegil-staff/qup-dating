// apps/api/src/controllers/matchController.js
import { Match } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { HttpError } from "../lib/HttpError.js";
import { publicProfile } from "../lib/serialize.js";

async function findMyMatch(req) {
  const match = await Match.findOne({ _id: req.params.id, users: req.user._id, endedAt: null });
  if (!match) throw new HttpError(404, "errors.generic");
  return match;
}

const toMessage = (m, myId) => ({
  id: String(m._id),
  text: m.text,
  mine: String(m.from) === String(myId),
  createdAt: m.createdAt,
});

// GET /api/matches
export async function listMatches(req, res) {
  const matches = await Match.find({ users: req.user._id, endedAt: null })
    .sort({ lastMessageAt: -1, createdAt: -1 })
    .populate("users")
    .lean();

  res.json({
    matches: matches
      .map((m) => {
        const other = m.users.find((u) => u && String(u._id) !== String(req.user._id));
        return other ? { id: String(m._id), person: publicProfile(other), lastMessageAt: m.lastMessageAt, createdAt: m.createdAt } : null;
      })
      .filter(Boolean),
  });
}

// GET /api/matches/:id/messages?after=ISO
export async function listMessages(req, res) {
  const match = await findMyMatch(req);
  const query = { match: match._id };
  const after = req.query.after ? new Date(String(req.query.after)) : null;
  if (after && !Number.isNaN(after.getTime())) query.createdAt = { $gt: after };

  const messages = await Message.find(query).sort({ createdAt: 1 }).limit(200).lean();
  res.json({ messages: messages.map((m) => toMessage(m, req.user._id)) });
}

// POST /api/matches/:id/messages — { text }
export async function sendMessage(req, res) {
  const match = await findMyMatch(req);
  const message = await Message.create({ match: match._id, from: req.user._id, text: req.body.text });
  match.lastMessageAt = message.createdAt;
  await match.save();
  res.status(201).json({ message: toMessage(message, req.user._id) });
}
