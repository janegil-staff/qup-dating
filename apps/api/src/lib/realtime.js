// apps/api/src/lib/realtime.js
// Socket.IO: instant messages, typing, read receipts and online status.
// Every signed-in device joins the room "user:<id>", so emitToUser reaches all of that person's devices.
// Database lookups are passed in, so this can be tested without MongoDB.
import { Server } from "socket.io";
import { readToken } from "./token.js";

let io = null;
const sockets = new Map(); // userId → number of open connections

export const isOnline = (userId) => (sockets.get(String(userId)) ?? 0) > 0;
export const emitToUser = (userId, event, payload) => io?.to(`user:${userId}`).emit(event, payload);
/** Closes every connection of this user, e.g. when they are banned. */
export const disconnectUser = (userId) => io?.in(`user:${userId}`).disconnectSockets(true);

/**
 * deps:
 *   otherInMatch(matchId, userId) → the other user's id, or null if userId isn't in that match
 *   peersOf(userId)               → ids of everyone userId has a match with (they see the online dot)
 *   markRead(matchId, userId)     → Date the chat was read
 *   touch(userId)                 → saves lastActiveAt when the last device disconnects
 *   allowed(userId, version)      → false for banned or deleted accounts, or an old session (optional).
 *                                   version is null for short-lived real-time tokens.
 */
export function initRealtime(httpServer, { corsOrigins = [], otherInMatch, peersOf, markRead, touch, allowed = async () => true }) {
  io = new Server(httpServer, { cors: { origin: corsOrigins, credentials: true } });

  io.use(async (socket, next) => {
    const session = readToken(socket.handshake.auth?.token, { realtime: true });
    const userId = session?.userId;
    if (!userId || !(await allowed(userId, session.realtime ? null : session.version).catch(() => false))) return next(new Error("unauthorized"));
    socket.data.userId = userId;
    next();
  });

  const announce = async (userId, online) => {
    const at = new Date();
    for (const peer of await peersOf(userId).catch(() => [])) emitToUser(peer, "presence", { userId, online, lastActiveAt: at });
  };

  io.on("connection", (socket) => {
    const { userId } = socket.data;
    socket.join(`user:${userId}`);
    const count = (sockets.get(userId) ?? 0) + 1;
    sockets.set(userId, count);
    if (count === 1) announce(userId, true);

    // { matchId, typing } → the other person sees the typing dots
    socket.on("typing", async ({ matchId, typing } = {}) => {
      const other = await otherInMatch(matchId, userId).catch(() => null);
      if (other) emitToUser(other, "typing", { matchId, userId, typing: Boolean(typing) });
    });

    // { matchId } → saved, and the other person sees "Seen"
    socket.on("read", async ({ matchId } = {}) => {
      const other = await otherInMatch(matchId, userId).catch(() => null);
      if (!other) return;
      const at = await markRead(matchId, userId);
      emitToUser(other, "read", { matchId, userId, at });
      emitToUser(userId, "unread:changed", {}); // the Matches badge on all your devices
    });

    socket.on("disconnect", async () => {
      const left = (sockets.get(userId) ?? 1) - 1;
      if (left > 0) return sockets.set(userId, left);
      sockets.delete(userId);
      await touch(userId).catch(() => {});
      announce(userId, false);
    });
  });

  return io;
}

/** For tests: forget connections between runs. */
export const _resetRealtime = () => {
  sockets.clear();
  io = null;
};
