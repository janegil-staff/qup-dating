// apps/api/src/controllers/callController.js
// Video calls: start (rings the other person), accept, decline, end. Only matched people who have both written in
// the chat can call, and only when neither has turned calls off. The call ends up as a line in the chat.
import { Call } from "../models/Call.js";
import { Match } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { User } from "../models/User.js";
import { HttpError } from "../lib/HttpError.js";
import { publicProfile } from "../lib/serialize.js";
import { emitToUser, isOnline } from "../lib/realtime.js";
import { pushTo } from "../lib/chat.js";
import { OPEN, RING_MS, callLog, callToken, callsConfigured, callsUnlocked, staleFilter } from "../lib/calls.js";
import { env } from "../config/env.js";

const ringTimers = new Map(); // callId → timer that marks it missed

const callJson = (call, person) => ({
  id: String(call._id),
  matchId: String(call.match),
  status: call.status,
  person: person ? publicProfile(person) : undefined,
});

/** Closes calls a restart left open, so they don't make anyone look busy. */
async function closeStale() {
  const [ringing, active] = staleFilter().$or;
  const endedAt = new Date();
  await Promise.all([Call.updateMany(ringing, { $set: { status: "missed", endedAt } }), Call.updateMany(active, { $set: { status: "ended", endedAt } })]);
}

/** Puts the call in the chat as a message from the caller, and tells both sides that the call is over. */
async function finish(call, status, reason) {
  call.status = status;
  call.endedAt = new Date();
  await call.save();
  clearTimeout(ringTimers.get(String(call._id)));
  ringTimers.delete(String(call._id));

  const log = callLog(call, call.endedAt);
  const message = await Message.create({ match: call.match, from: call.from, kind: "call", call: log });
  const set = { lastMessageAt: message.createdAt, lastMessage: { text: "", kind: "call", from: call.from, createdAt: message.createdAt } };
  set[`lastReadAt.${call.from}`] = message.createdAt;
  if (log.status !== "missed") set[`lastReadAt.${call.to}`] = message.createdAt; // a missed call stays unread for them
  await Match.updateOne({ _id: call.match }, { $set: set });

  const payload = { callId: String(call._id), matchId: String(call.match), reason };
  for (const userId of [String(call.from), String(call.to)]) {
    emitToUser(userId, "call:ended", payload);
    emitToUser(userId, "message:new", { matchId: String(call.match), message: { id: String(message._id), kind: "call", text: "", media: null, quote: null, call: log, reactions: [], mine: userId === String(call.from), createdAt: message.createdAt } });
  }
  emitToUser(String(call.to), "unread:changed", {});
  return log;
}

async function ringOut(callId) {
  ringTimers.delete(String(callId));
  const call = await Call.findOne({ _id: callId, status: "ringing" });
  if (!call) return;
  await finish(call, "missed", "noAnswer");
  const caller = await User.findById(call.from, { name: 1 }).lean();
  pushTo(String(call.to), (t) => ({ title: t("call.missedPush", { name: caller?.name ?? "" }), body: t("call.missedPushText"), data: { url: `/chat/${call.match}`, matchId: String(call.match) } }), "messages").catch(() => {});
}

// POST /api/matches/:id/call — ring the other person; you get the room and your token
export async function startCall(req, res) {
  if (!callsConfigured()) throw new HttpError(503, "errors.callsUnavailable");
  const me = req.user;
  const match = await Match.findOne({ _id: req.params.id, users: me._id, endedAt: null }).populate("users");
  if (!match) throw new HttpError(404, "errors.generic");
  const other = match.users.find((u) => String(u._id) !== String(me._id));
  if (!other?.name || other.bannedAt) throw new HttpError(404, "errors.generic");
  if (me.allowCalls === false || other.allowCalls === false) throw new HttpError(403, "errors.callsOff");
  if (!(await callsUnlocked(Message, match._id, me._id, other._id))) throw new HttpError(403, "errors.callLocked");

  await closeStale();
  const people = [me._id, other._id];
  if (await Call.exists({ status: { $in: OPEN }, $or: [{ from: { $in: people } }, { to: { $in: people } }] })) throw new HttpError(409, "errors.callBusy");

  const call = await Call.create({ match: match._id, from: me._id, to: other._id });
  const callId = String(call._id);
  ringTimers.set(callId, setTimeout(() => ringOut(callId).catch(() => {}), RING_MS));

  emitToUser(String(other._id), "call:incoming", { call: callJson(call, me) });
  if (!isOnline(other._id)) {
    pushTo(String(other._id), (t) => ({ title: t("call.push", { name: me.name }), body: t("call.pushText"), data: { url: `/chat/${match._id}`, matchId: String(match._id), callId } })).catch(() => {});
  }
  res.status(201).json({ call: callJson(call, other), url: env.livekit.url, token: await callToken(callId, me) });
}

// GET /api/calls/incoming — a call ringing for you now (the app asks when it opens from a push)
export async function incomingCall(req, res) {
  await closeStale();
  const call = await Call.findOne({ to: req.user._id, status: "ringing" }).sort({ createdAt: -1 });
  const caller = call && (await User.findById(call.from));
  res.json({ call: call && caller ? callJson(call, caller) : null });
}

// POST /api/calls/:id/accept — you join the room; the caller is told
export async function acceptCall(req, res) {
  const call = await Call.findOneAndUpdate({ _id: req.params.id, to: req.user._id, status: "ringing" }, { $set: { status: "active", answeredAt: new Date() } }, { new: true });
  if (!call) throw new HttpError(409, "errors.callOver");
  clearTimeout(ringTimers.get(String(call._id)));
  ringTimers.delete(String(call._id));
  const caller = await User.findById(call.from);
  emitToUser(String(call.from), "call:accepted", { callId: String(call._id) });
  emitToUser(String(call.to), "call:handled", { callId: String(call._id) }); // your other devices stop ringing
  res.json({ call: callJson(call, caller), url: env.livekit.url, token: await callToken(String(call._id), req.user) });
}

// POST /api/calls/:id/decline
export async function declineCall(req, res) {
  const call = await Call.findOne({ _id: req.params.id, to: req.user._id, status: "ringing" });
  if (!call) throw new HttpError(409, "errors.callOver");
  await finish(call, "declined", "declined");
  res.status(204).end();
}

// POST /api/calls/:id/end — hang up (the caller before an answer cancels it)
export async function endCall(req, res) {
  const me = req.user._id;
  const call = await Call.findOne({ _id: req.params.id, status: { $in: OPEN }, $or: [{ from: me }, { to: me }] });
  if (!call) return res.status(204).end(); // already over: nothing to do
  if (call.status === "ringing") {
    if (String(call.to) === String(me)) await finish(call, "declined", "declined");
    else await finish(call, "cancelled", "cancelled");
  } else {
    await finish(call, "ended", "hungUp");
  }
  res.status(204).end();
}
