// apps/api/test/photoCheck.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHECK_URL, HAS_VISIBLE_PHOTO, checkPhoto, decidePhoto, photoChecksConfigured } from "../src/lib/photoCheck.js";
import { privateProfile, publicProfile } from "../src/lib/serialize.js";

const config = { apiUser: "123", apiSecret: "secret" };
const answer = (nudity = {}, gore = 0) => ({ status: "success", nudity: { none: 0.9, ...nudity }, gore: { prob: gore } });

test("decides from the scores: explicit or gore is rejected, borderline goes to review, the rest is ok", () => {
  assert.equal(decidePhoto(answer()).status, "ok");
  assert.deepEqual(decidePhoto(answer({ erotica: 0.8 })), { status: "rejected", reason: "nudity", scores: { explicit: 0.8, suggestive: 0, gore: 0 } });
  assert.equal(decidePhoto(answer({ sexual_display: 0.6 })).status, "rejected");
  assert.equal(decidePhoto(answer({}, 0.9)).reason, "gore");
  assert.equal(decidePhoto(answer({ very_suggestive: 0.9 })).status, "review");
  assert.equal(decidePhoto(answer({ erotica: 0.3 })).status, "review", "unsure: a person decides");
  assert.equal(decidePhoto(answer({ suggestive: 0.9, mildly_suggestive: 0.9 })).status, "ok", "a swimsuit or a low neckline is fine");
});

test("asks Sightengine by POST with the photo's URL, and holds the photo when the check fails", async () => {
  let sent;
  const ok = await checkPhoto("https://res.cloudinary.com/x/a.jpg", {
    config,
    fetchImpl: async (url, init) => ((sent = { url, body: Object.fromEntries(init.body) }), { status: 200, json: async () => answer({ erotica: 0.9 }) }),
  });
  assert.equal(sent.url, CHECK_URL);
  assert.deepEqual(sent.body, { url: "https://res.cloudinary.com/x/a.jpg", models: "nudity-2.1,gore-2.0", api_user: "123", api_secret: "secret" });
  assert.equal(ok.status, "rejected");

  const quiet = { warn() {} };
  const down = await checkPhoto("u", { config, log: quiet, fetchImpl: async () => { throw new Error("offline"); } });
  assert.deepEqual(down, { status: "review", reason: "checkFailed", scores: null });
  const quota = await checkPhoto("u", { config, log: quiet, fetchImpl: async () => ({ status: 429, json: async () => ({ status: "failure", error: { message: "quota" } }) }) });
  assert.equal(quota.status, "review");
});

test("without keys there are no checks: every photo is ok", async () => {
  assert.equal(photoChecksConfigured({ apiUser: "", apiSecret: "" }), false);
  assert.deepEqual(await checkPhoto("u", { config: { apiUser: "", apiSecret: "" }, fetchImpl: () => assert.fail("no call") }), { status: "ok", reason: null, scores: null });
});

test("held photos are hidden from others, and shown to their owner with how they stand", () => {
  const user = {
    _id: "u1",
    name: "Anna",
    birthDate: new Date("1990-05-01"),
    email: "anna@example.com",
    photos: [{ url: "a.jpg", status: "rejected" }, { url: "b.jpg", status: "ok" }, { url: "c.jpg" }, { url: "d.jpg", status: "review" }],
  };
  assert.deepEqual(publicProfile(user).photos, ["b.jpg", "c.jpg"]);
  const mine = privateProfile(user);
  assert.deepEqual(mine.photos, ["a.jpg", "b.jpg", "c.jpg", "d.jpg"]);
  assert.deepEqual(mine.photoStatus, ["rejected", "ok", "ok", "review"]);
  // Photos others may see: new-style ones that aren't held, and old-style plain URL strings
  assert.deepEqual(HAS_VISIBLE_PHOTO, { $or: [{ photos: { $elemMatch: { status: { $nin: ["review", "rejected"] } } } }, { photos: { $type: "string" } }] });
});

test("chat photos: nudity or gore is shown blurred, a failed check isn't", async () => {
  const { isSensitive } = await import("../src/lib/photoCheck.js");
  const reply = (r) => async () => ({ status: 200, json: async () => r });
  assert.equal(await isSensitive("u", { config, fetchImpl: reply(answer({ sexual_display: 0.9 })) }), true);
  assert.equal(await isSensitive("u", { config, fetchImpl: reply(answer({ very_suggestive: 0.95 })) }), true);
  assert.equal(await isSensitive("u", { config, fetchImpl: reply(answer()) }), false);
  assert.equal(await isSensitive("u", { config, log: { warn() {} }, fetchImpl: async () => { throw new Error("down"); } }), false);
  assert.equal(await isSensitive("u", { config: { apiUser: "", apiSecret: "" } }), false);
});
