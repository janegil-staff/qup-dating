// apps/api/src/controllers/safetyController.js
import { Block } from "../models/Block.js";
import { Report } from "../models/Report.js";
import { Match, pairKeyOf } from "../models/Match.js";
import { HttpError } from "../lib/HttpError.js";

// Blocking hides both people from each other and ends any match (messages are kept for moderation).
async function blockUser(me, userId) {
  if (String(me._id) === userId) throw new HttpError(400, "errors.generic");
  await Block.updateOne({ from: me._id, to: userId }, { $setOnInsert: { from: me._id, to: userId } }, { upsert: true });
  await Match.updateOne({ pairKey: pairKeyOf(me._id, userId), endedAt: null }, { $set: { endedAt: new Date() } });
}

// POST /api/safety/block — { userId }
export async function block(req, res) {
  await blockUser(req.user, req.body.userId);
  res.status(204).end();
}

// POST /api/safety/report — { userId, reason, details? }
// Reporting someone also blocks them, as the app stores expect.
export async function report(req, res) {
  const { userId, reason, details } = req.body;
  await Report.create({ from: req.user._id, about: userId, reason, details });
  await blockUser(req.user, userId);
  res.status(204).end();
}
