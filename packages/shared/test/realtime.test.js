// packages/shared/test/realtime.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { activeRecently, dayLabel, erasedMessage, lastMessageText, presenceKey, timeAgo } from "../src/realtime.js";

const now = new Date(2026, 11, 17, 15, 0);

test("dayLabel says today / yesterday in the user's language, capitalised", () => {
  assert.equal(dayLabel(new Date(2026, 11, 17, 9, 0), "en", now), "Today");
  assert.equal(dayLabel(new Date(2026, 11, 16, 23, 0), "en", now), "Yesterday");
  assert.equal(dayLabel(new Date(2026, 11, 16, 23, 0), "nb", now), "I går");
  assert.match(dayLabel(new Date(2026, 11, 1), "en", now), /1 December|December 1/);
});

test("timeAgo is relative and localised", () => {
  assert.equal(timeAgo(new Date(now - 5 * 60000), "en", now.getTime()), "5 minutes ago");
  assert.equal(timeAgo(new Date(now - 5 * 60000), "nb", now.getTime()), "for 5 minutter siden");
  assert.equal(timeAgo(new Date(now - 10000), "en", now.getTime()), "this minute");
});

test("presence: now, today, yesterday, this week, then nothing", () => {
  const now = new Date(2026, 11, 17, 21, 0).getTime(); // 17 Dec, 21:00 local time
  const at = (y, m, d, h, min = 0) => ({ lastActiveAt: new Date(y, m, d, h, min).toISOString() });
  assert.equal(presenceKey({ online: true }, now), "presence.now");
  assert.equal(presenceKey(at(2026, 11, 17, 20, 50), now), "presence.now", "10 minutes ago");
  assert.equal(presenceKey(at(2026, 11, 17, 8), now), "presence.today");
  assert.equal(presenceKey(at(2026, 11, 16, 23), now), "presence.yesterday");
  assert.equal(presenceKey(at(2026, 11, 13, 12), now), "presence.week");
  assert.equal(presenceKey(at(2026, 11, 1, 12), now), null, "longer ago shows nothing");
  assert.equal(presenceKey({}, now), null);
  assert.equal(presenceKey({ lastActiveAt: "nonsense" }, now), null);
  assert.equal(activeRecently(at(2026, 11, 17, 8), now), true);
  assert.equal(activeRecently(at(2026, 11, 16, 23), now), false);
});

test("timeAgo without Intl.RelativeTimeFormat: a clock time today, a short date before", () => {
  const saved = Intl.RelativeTimeFormat;
  Intl.RelativeTimeFormat = undefined; // like Hermes
  try {
    const now = new Date(2026, 11, 17, 21, 0).getTime();
    assert.match(timeAgo(new Date(2026, 11, 17, 14, 5), "en-GB", now), /^14:05$/);
    assert.equal(timeAgo(new Date(2026, 11, 11, 9), "en-GB", now), "11 Dec");
  } finally {
    Intl.RelativeTimeFormat = saved;
  }
});

test("call length reads like a clock, and the chat line fits the outcome", async () => {
  const { callDuration, callLogText } = await import("../src/realtime.js");
  assert.equal(callDuration(7), "0:07");
  assert.equal(callDuration(205), "3:25");
  assert.equal(callDuration(3729), "1:02:09");
  assert.equal(callDuration(-3), "0:00");
  assert.deepEqual(callLogText({ status: "answered", seconds: 65 }), ["call.logAnswered", { time: "1:05" }]);
  assert.deepEqual(callLogText({ status: "missed" }), ["call.logMissed", {}]);
  assert.deepEqual(callLogText({ status: "declined" }), ["call.logDeclined", {}]);
});

test("a deleted message keeps only who sent it and when", () => {
  const m = { id: "1", kind: "photo", text: "hi", media: { url: "u" }, quote: { prompt: "p" }, reactions: [{ emoji: "❤️", mine: true }], mine: true, createdAt: "x" };
  assert.deepEqual(erasedMessage(m), { id: "1", kind: "photo", text: "", media: null, quote: null, reactions: [], mine: true, createdAt: "x", deleted: true });
});

test("lastMessageText: what a chat list shows for the last message", () => {
  const t = (k) => ({ "chat.deleted": "Message deleted", "call.title": "Video call", "chat.photo": "Photo" })[k];
  assert.equal(lastMessageText({ kind: "deleted", text: "" }, t), "Message deleted");
  assert.equal(lastMessageText({ kind: "call" }, t), "📹 Video call");
  assert.equal(lastMessageText({ kind: "photo" }, t), "📷 Photo");
  assert.equal(lastMessageText({ kind: "gif" }, t), "GIF");
  assert.equal(lastMessageText({ kind: "text", text: "Hei" }, t), "Hei");
  assert.equal(lastMessageText({ kind: "reply", text: "" }, t), "❤️");
});
