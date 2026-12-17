// apps/api/test/picks.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { choosePicks, dailyJitter, nextPicksAt, pickDay, PICKS_PER_DAY, scorePick } from "../src/lib/picks.js";

const NOW = Date.parse("2026-12-17T20:00:00Z");
const me = { _id: "me1", interests: ["skiing", "coffee", "dogs"], goal: "longTerm", languages: ["nb", "en"] };
const person = (id, extra = {}) => ({ id, interests: [], goal: null, verified: false, distanceKm: 30, photos: ["a"], prompts: [], languages: [], lastActiveAt: null, ...extra });

test("a pick says why: shared interests first, then goal, verified and close by, at most two", () => {
  const { reasons } = scorePick(me, person("a", { interests: ["coffee", "skiing", "wine"], goal: "longTerm", verified: true, distanceKm: 3 }), NOW);
  assert.deepEqual(reasons, [
    { key: "picks.inCommon", interest: "coffee", more: 1 },
    { key: "picks.sameGoal", goal: "longTerm" },
  ]);
  assert.deepEqual(scorePick(me, person("b", { verified: true, distanceKm: 4 }), NOW).reasons, [{ key: "verify.badge" }, { key: "picks.nearby" }]);
  assert.deepEqual(scorePick(me, person("c"), NOW).reasons, []);
});

test("a better fit scores higher; activity and a full profile count too", () => {
  const plain = scorePick(me, person("a"), NOW).score;
  assert.ok(scorePick(me, person("b", { interests: ["dogs"] }), NOW).score > plain);
  assert.ok(scorePick(me, person("c", { lastActiveAt: new Date(NOW - 3600e3) }), NOW).score > plain);
  assert.ok(scorePick(me, person("d", { photos: ["1", "2", "3"], prompts: [{}, {}] }), NOW).score > plain);
  assert.equal(scorePick({ _id: "x" }, person("e", { goal: null }), NOW).reasons.length, 0); // no goal set: no "same goal"
});

test("the day's picks are the best fits, the same all day, and change the next day", () => {
  const people = [
    ...Array.from({ length: 20 }, (_, i) => person(`p${i}`)),
    person("best", { interests: ["skiing", "coffee", "dogs"], goal: "longTerm", verified: true, distanceKm: 2 }),
  ];
  const today = choosePicks(me, people, "2026-12-17", undefined, NOW);
  assert.equal(today.length, PICKS_PER_DAY);
  assert.equal(today[0].id, "best");
  assert.ok(today.every((p) => Array.isArray(p.reasons)));
  assert.deepEqual(choosePicks(me, [...people].reverse(), "2026-12-17", undefined, NOW).map((p) => p.id), today.map((p) => p.id));

  const days = new Set(["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"].map((d) => choosePicks(me, people, d, undefined, NOW).slice(1).map((p) => p.id).join()));
  assert.ok(days.size > 1, "equal fits are mixed differently on other days");
  assert.equal(choosePicks(me, [], "2026-12-17").length, 0);
});

test("picks belong to a UTC day; the next ones come at midnight UTC", () => {
  assert.equal(pickDay(new Date("2026-12-17T23:30:00Z")), "2026-12-17");
  assert.equal(nextPicksAt(new Date("2026-12-17T23:30:00Z")).toISOString(), "2026-12-18T00:00:00.000Z");
  const j = dailyJitter("me", "you", "2026-12-17");
  assert.ok(j >= 0 && j < 1);
  assert.equal(dailyJitter("me", "you", "2026-12-17"), j);
});
