// packages/shared/test/profileOptions.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { profileSchema } from "../src/schemas.js";
import { GOAL_KEYS, INTEREST_KEYS, PROMPTS, profileCompleteness } from "../src/profileOptions.js";

const ok = (patch) => profileSchema.safeParse(patch).success;

test("prompts: up to 3, known questions, each once, answers trimmed and at most 150 characters", () => {
  assert.ok(ok({ prompts: [{ key: "perfectSunday", answer: "  Coffee and a long walk  " }] }));
  assert.equal(profileSchema.parse({ prompts: [{ key: "perfectSunday", answer: "  Coffee  " }] }).prompts[0].answer, "Coffee");
  assert.ok(!ok({ prompts: [{ key: "madeUp", answer: "x" }] }));
  assert.ok(!ok({ prompts: [{ key: "geekOut", answer: "   " }] }));
  assert.ok(!ok({ prompts: [{ key: "geekOut", answer: "x".repeat(151) }] }));
  assert.ok(!ok({ prompts: [{ key: "geekOut", answer: "a" }, { key: "geekOut", answer: "b" }] }));
  assert.ok(!ok({ prompts: PROMPTS.slice(0, 4).map((key) => ({ key, answer: "x" })) }));
});

test("interests, goal, height, job and languages are checked", () => {
  assert.ok(ok({ interests: ["hiking", "coffee"], goal: "longTerm", heightCm: 178, job: "Nurse", languages: ["nb", "en"] }));
  assert.ok(ok({ goal: null, heightCm: null })); // clearing is allowed
  assert.ok(!ok({ interests: INTEREST_KEYS.slice(0, 9) }));
  assert.ok(!ok({ interests: ["hiking", "hiking"] }));
  assert.ok(!ok({ interests: ["skydiving"] }));
  assert.ok(!ok({ goal: "marriageTomorrow" }));
  assert.ok(!ok({ heightCm: 90 }));
  assert.ok(!ok({ heightCm: 180.5 }));
  assert.ok(!ok({ job: "x".repeat(61) }));
  assert.ok(!ok({ languages: ["xx"] }));
  assert.equal(GOAL_KEYS.length, 5);
});

test("profileCompleteness adds up to 100 and points at the next thing to do", () => {
  assert.deepEqual(profileCompleteness({}), { percent: 0, next: "photos.title" });
  const full = {
    photos: ["a", "b", "c"],
    bio: "Hei",
    prompts: PROMPTS.slice(0, 3).map((key) => ({ key, answer: "x" })),
    interests: ["hiking", "coffee", "dogs"],
    goal: "longTerm",
    gender: "woman",
    interestedIn: ["man"],
    heightCm: 170,
    job: "Designer",
    languages: ["nb"],
  };
  assert.deepEqual(profileCompleteness(full), { percent: 100, next: null });
  assert.deepEqual(profileCompleteness({ ...full, goal: null }), { percent: 90, next: "profile.goal" });
  assert.equal(profileCompleteness({ ...full, photos: ["a"] }).percent, 90);
});

test("worldwide is an on/off setting next to the distance", () => {
  assert.equal(profileSchema.parse({ worldwide: true, maxDistanceKm: 50 }).worldwide, true);
  assert.ok(!profileSchema.safeParse({ worldwide: "yes" }).success);
});

test("placeLabel names the country in the reader's language", async () => {
  const { placeLabel } = await import("../src/profileOptions.js");
  assert.equal(placeLabel({ name: "Bergen", country: "NO" }, "en"), "Bergen, Norway");
  assert.equal(placeLabel({ name: "Bergen", country: "NO" }, "nb"), "Bergen, Norge");
  assert.equal(placeLabel({ name: "Bergen", country: "XQ" }, "en"), "Bergen, XQ");
  assert.equal(placeLabel(null), "");
});

test("a daily pick's reasons become chip labels in the reader's language", async () => {
  const { pickReason } = await import("../src/profileOptions.js");
  const { createTranslator } = await import("../src/i18n-core.js");
  const { readFileSync } = await import("node:fs");
  const load = (code) => JSON.parse(readFileSync(new URL(`../locales/${code}.json`, import.meta.url), "utf8"));
  const en = createTranslator(load("en"));
  const nb = createTranslator(load("nb"), load("en"));
  assert.deepEqual(pickReason(en, { key: "picks.inCommon", interest: "skiing", more: 0 }), { icon: "⛷️", text: "In common: Skiing" });
  assert.deepEqual(pickReason(en, { key: "picks.inCommon", interest: "coffee", more: 2 }), { icon: "☕", text: "In common: Coffee +2" });
  assert.equal(pickReason(nb, { key: "picks.sameGoal", goal: "longTerm" }).text, "Samme mål som deg");
  assert.deepEqual(pickReason(en, { key: "verify.badge" }), { icon: "✓", text: "Verified" });
  assert.equal(pickReason(en, { key: "picks.nearby" }).text, "Close to you");
  assert.equal(pickReason(en, { key: "something.new" }), null);
});
