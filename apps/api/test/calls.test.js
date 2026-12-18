// apps/api/test/calls.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeJwt } from "jose";
import { RING_MS, STALE_ACTIVE_MS, STALE_RINGING_MS, callLog, callToken, callsConfigured, callsUnlocked, roomName, staleFilter } from "../src/lib/calls.js";

const config = { url: "wss://qup.livekit.cloud", apiKey: "APIkey123", apiSecret: "a-secret-that-is-long-enough-for-hs256" };

test("calls need all three LiveKit settings", () => {
  assert.equal(callsConfigured(config), true);
  assert.equal(callsConfigured({ ...config, apiSecret: "" }), false);
  assert.equal(callsConfigured({ url: "", apiKey: "", apiSecret: "" }), false);
});

test("a token lets one person into that call's room only", async () => {
  const jwt = await callToken("c1", { _id: "u1", name: "Anna" }, config);
  const claims = decodeJwt(jwt);
  assert.equal(claims.iss, "APIkey123");
  assert.equal(claims.sub, "u1");
  assert.equal(claims.name, "Anna");
  assert.equal(claims.video.room, roomName("c1"));
  assert.equal(claims.video.roomJoin, true);
  assert.equal(claims.video.roomCreate, undefined, "can't make other rooms");
  assert.equal(claims.exp - claims.nbf, 2 * 3600, "valid for 2 hours");
});

test("unlocked only when both have written", async () => {
  const fake = (senders) => ({ exists: async ({ from }) => (senders.includes(from) ? { _id: 1 } : null) });
  assert.equal(await callsUnlocked(fake(["a", "b"]), "m", "a", "b"), true);
  assert.equal(await callsUnlocked(fake(["a"]), "m", "a", "b"), false);
  assert.equal(await callsUnlocked(fake([]), "m", "a", "b"), false);
});

test("the chat line: answered with its length, otherwise missed or declined", () => {
  const answeredAt = new Date("2026-12-18T12:00:00Z");
  assert.deepEqual(callLog({ status: "ended", answeredAt }, new Date("2026-12-18T12:03:25Z")), { status: "answered", seconds: 205 });
  assert.deepEqual(callLog({ status: "declined" }), { status: "declined", seconds: 0 });
  assert.deepEqual(callLog({ status: "missed" }), { status: "missed", seconds: 0 });
  assert.deepEqual(callLog({ status: "cancelled" }), { status: "missed", seconds: 0 });
});

test("calls left open by a restart are found by age", () => {
  const now = Date.UTC(2026, 11, 18, 12);
  const [ringing, active] = staleFilter(now).$or;
  assert.equal(ringing.status, "ringing");
  assert.equal(+ringing.createdAt.$lt, now - STALE_RINGING_MS);
  assert.ok(STALE_RINGING_MS > RING_MS, "a call still ringing normally isn't stale");
  assert.equal(active.status, "active");
  assert.equal(+active.answeredAt.$lt, now - STALE_ACTIVE_MS);
});
