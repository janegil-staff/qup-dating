// apps/api/test/push.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { EXPO_PUSH_URL, isExpoToken, preview, sendPush } from "../src/lib/push.js";
import { tFor } from "../src/lib/i18n.js";

const tok = (i) => `ExponentPushToken[${String(i).padStart(22, "x")}]`;

test("only real Expo push tokens are used, each once", () => {
  assert.ok(isExpoToken(tok(1)));
  assert.ok(isExpoToken("ExpoPushToken[abc]"));
  assert.equal(isExpoToken("abc"), false);
  assert.equal(isExpoToken(null), false);
});

test("sends in batches of 100 and returns tokens Expo no longer knows", async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    requests.push([url, body]);
    return { json: async () => ({ data: body.map((m) => (m.to === tok(7) ? { status: "error", details: { error: "DeviceNotRegistered" } } : { status: "ok", id: "1" })) }) };
  };
  const tokens = [...Array.from({ length: 150 }, (_, i) => tok(i)), tok(1), "garbage"];
  const dead = await sendPush(tokens, { title: "Hi", body: "There", data: { url: "/chat/1" } }, fetchImpl);

  assert.deepEqual(requests.map(([, b]) => b.length), [100, 50]);
  assert.equal(requests[0][0], EXPO_PUSH_URL);
  assert.deepEqual(requests[0][1][0], { to: tok(0), title: "Hi", body: "There", data: { url: "/chat/1" }, sound: "default", channelId: "default" });
  assert.deepEqual(dead, [tok(7)]);
});

test("a failing push service never throws", async () => {
  const dead = await sendPush([tok(1)], { title: "x", body: "y" }, async () => {
    throw new Error("offline");
  });
  assert.deepEqual(dead, []);
});

test("message previews are shortened", () => {
  assert.equal(preview("Hei!"), "Hei!");
  assert.equal(preview("a".repeat(200)).length, 120);
  assert.ok(preview("a".repeat(200)).endsWith("…"));
});

test("push texts come in the recipient's language", () => {
  assert.equal(tFor("nb")("swipe.matchWith", { name: "Emma" }), "Du og Emma liker hverandre.");
  assert.equal(tFor("ja")("swipe.itsAMatch"), "マッチしました！");
  assert.equal(tFor("unknown")("swipe.itsAMatch"), "It's a match!");
});

test("a badge number goes with the push when given", async () => {
  let sent;
  const fetchImpl = async (url, init) => ((sent = JSON.parse(init.body)), { json: async () => ({ data: [] }) });
  await sendPush([tok(1)], { title: "Anna", body: "Hi", data: {}, badge: 4 }, fetchImpl);
  assert.equal(sent[0].badge, 4);
  await sendPush([tok(1)], { title: "Anna", body: "Hi", data: {} }, fetchImpl);
  assert.equal("badge" in sent[0], false);
});
