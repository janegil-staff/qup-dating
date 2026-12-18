// apps/api/src/lib/calls.js
// Video calls through LiveKit (livekit.io). Our API decides who may call whom and rings the other person over the
// socket; LiveKit carries the video. Each call is its own LiveKit room, and only the two people get a token for it.
import { AccessToken } from "livekit-server-sdk";
import { env } from "../config/env.js";

export const RING_MS = 30_000; // unanswered after this: missed
export const STALE_RINGING_MS = RING_MS + 15_000; // left ringing by a restart
export const STALE_ACTIVE_MS = 4 * 3600_000; // left active by a restart or a lost "end"
export const OPEN = ["ringing", "active"];

export const callsConfigured = (config = env.livekit) => Boolean(config.url && config.apiKey && config.apiSecret);

export const roomName = (callId) => `call_${callId}`;

/** A token that lets one person into one call's room, for 2 hours. */
export async function callToken(callId, user, config = env.livekit) {
  const token = new AccessToken(config.apiKey, config.apiSecret, { identity: String(user._id), name: user.name, ttl: "2h" });
  token.addGrant({ roomJoin: true, room: roomName(callId), canPublish: true, canSubscribe: true, canPublishData: false });
  return token.toJwt();
}

/** Calls left ringing or active by a restart, which can't be open anymore. */
export const staleFilter = (now = Date.now()) => ({
  $or: [
    { status: "ringing", createdAt: { $lt: new Date(now - STALE_RINGING_MS) } },
    { status: "active", answeredAt: { $lt: new Date(now - STALE_ACTIVE_MS) } },
  ],
});

/** Whether both people have written in this chat: video calls unlock then, so a new match can't cold-call. */
export async function callsUnlocked(Message, matchId, a, b) {
  const [fromA, fromB] = await Promise.all([Message.exists({ match: matchId, from: a }), Message.exists({ match: matchId, from: b })]);
  return Boolean(fromA && fromB);
}

/** How the call shows in the chat: answered (with seconds), missed or declined. */
export function callLog(call, now = new Date()) {
  if (call.status === "ended") return { status: "answered", seconds: Math.max(0, Math.round((now - call.answeredAt) / 1000)) };
  if (call.status === "declined") return { status: "declined", seconds: 0 };
  return { status: "missed", seconds: 0 }; // missed or cancelled: the other person didn't get to answer
}
