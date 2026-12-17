// packages/shared/test/realtime.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayLabel, timeAgo } from "../src/realtime.js";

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
