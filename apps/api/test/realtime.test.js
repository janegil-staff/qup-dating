// apps/api/test/realtime.test.js
// A real Socket.IO server and clients, with stand-in database functions.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { io as connect } from "socket.io-client";
import { _resetRealtime, disconnectUser, emitToUser, initRealtime, isOnline } from "../src/lib/realtime.js";
import { signRealtimeToken, signToken, verifyToken } from "../src/lib/token.js";

const A = "a".repeat(24);
const B = "b".repeat(24);
const C = "c".repeat(24);
const MATCH = "m".repeat(24);
const BANNED = "d".repeat(24);

let server;
let io;
let url;
let calls;
const clients = [];

const deps = {
  otherInMatch: async (matchId, userId) => (matchId !== MATCH ? null : userId === A ? B : userId === B ? A : null),
  peersOf: async (userId) => (userId === A ? [B] : userId === B ? [A] : []),
  markRead: async (matchId, userId) => (calls.push(["markRead", matchId, userId]), new Date("2026-12-17T12:00:00Z")),
  touch: async (userId) => calls.push(["touch", userId]),
  allowed: async (userId) => userId !== BANNED,
};

before(async () => {
  server = http.createServer();
  io = initRealtime(server, deps);
  await new Promise((r) => server.listen(0, r));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  for (const c of clients) c.disconnect();
  io.close();
  _resetRealtime();
});
beforeEach(async () => {
  while (clients.length) clients.pop().disconnect();
  await new Promise((r) => setTimeout(r, 150)); // let the server finish handling those disconnects
  calls = [];
});

function client(token) {
  const socket = connect(url, { auth: { token }, transports: ["websocket"], forceNew: true, reconnection: false });
  clients.push(socket);
  return socket;
}
const once = (socket, event, ms = 1500) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event}`)), ms);
    socket.once(event, (data) => (clearTimeout(timer), resolve(data)));
  });
const quiet = (socket, event, ms = 250) =>
  new Promise((resolve, reject) => {
    const fail = () => reject(new Error(`unexpected ${event}`));
    socket.once(event, fail);
    setTimeout(() => (socket.off(event, fail), resolve()), ms);
  });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("no token, or a bad one, is refused", async () => {
  const err = await once(client(undefined), "connect_error");
  assert.equal(err.message, "unauthorized");
  assert.equal((await once(client("nope"), "connect_error")).message, "unauthorized");
});

test("session tokens (app) and real-time tokens (website) both connect", async () => {
  await once(client(signToken(A)), "connect");
  await once(client(signRealtimeToken(B)), "connect");
});

test("real-time tokens don't work as a REST session", () => {
  assert.equal(verifyToken(signRealtimeToken(A)), null);
  assert.equal(verifyToken(signRealtimeToken(A), { realtime: true }), A);
  assert.equal(verifyToken(signToken(A)), A);
});

test("emitToUser reaches every device of that person, and nobody else", async () => {
  const phone = client(signToken(A));
  const laptop = client(signToken(A));
  const other = client(signToken(C));
  await Promise.all([once(phone, "connect"), once(laptop, "connect"), once(other, "connect")]);
  const got = Promise.all([once(phone, "message:new"), once(laptop, "message:new"), quiet(other, "message:new")]);
  emitToUser(A, "message:new", { matchId: MATCH, message: { text: "Hei" } });
  const [p, l] = await got;
  assert.equal(p.message.text, "Hei");
  assert.equal(l.message.text, "Hei");
});

test("online until the last device disconnects; matches see it come and go", async () => {
  const b = client(signToken(B));
  await once(b, "connect");
  const cameOnline = once(b, "presence");
  const phone = client(signToken(A));
  const laptop = client(signToken(A));
  await Promise.all([once(phone, "connect"), once(laptop, "connect")]);
  assert.deepEqual({ ...(await cameOnline), lastActiveAt: undefined }, { userId: A, online: true, lastActiveAt: undefined });
  assert.ok(isOnline(A));

  phone.disconnect();
  await wait(150);
  assert.ok(isOnline(A), "still online on the laptop");
  assert.equal(calls.filter((c) => c[0] === "touch").length, 0);

  const wentOffline = once(b, "presence");
  laptop.disconnect();
  const p = await wentOffline;
  assert.equal(p.online, false);
  assert.ok(p.lastActiveAt);
  assert.equal(isOnline(A), false);
  assert.deepEqual(calls.find((c) => c[0] === "touch"), ["touch", A]);
});

test("typing goes to the other person in the match, and only if you're in it", async () => {
  const a = client(signToken(A));
  const b = client(signToken(B));
  const c = client(signToken(C));
  await Promise.all([once(a, "connect"), once(b, "connect"), once(c, "connect")]);

  const seen = once(b, "typing");
  a.emit("typing", { matchId: MATCH, typing: true });
  assert.deepEqual(await seen, { matchId: MATCH, userId: A, typing: true });

  const nothing = Promise.all([quiet(a, "typing"), quiet(b, "typing")]);
  c.emit("typing", { matchId: MATCH, typing: true }); // C isn't in this match
  a.emit("typing", { matchId: "x".repeat(24), typing: true }); // not a match of A's
  await nothing;
});

test("read is saved and the other person sees it", async () => {
  const a = client(signToken(A));
  const b = client(signToken(B));
  await Promise.all([once(a, "connect"), once(b, "connect")]);
  const seen = once(a, "read");
  b.emit("read", { matchId: MATCH });
  const r = await seen;
  assert.equal(r.userId, B);
  assert.equal(r.at, "2026-12-17T12:00:00.000Z");
  assert.deepEqual(calls.find((x) => x[0] === "markRead"), ["markRead", MATCH, B]);
});

test("banned accounts can't connect", async () => {
  assert.equal((await once(client(signToken(BANNED)), "connect_error")).message, "unauthorized");
});

test("disconnectUser closes every device of that person, and nobody else's", async () => {
  const a1 = client(signToken(A));
  const a2 = client(signToken(A));
  const b = client(signToken(B));
  await Promise.all([once(a1, "connect"), once(a2, "connect"), once(b, "connect")]);
  const gone = Promise.all([once(a1, "disconnect"), once(a2, "disconnect")]);
  const stays = quiet(b, "disconnect");
  disconnectUser(A);
  await Promise.all([gone, stays]);
  await wait(100);
  assert.equal(isOnline(A), false);
  assert.equal(isOnline(B), true);
});
