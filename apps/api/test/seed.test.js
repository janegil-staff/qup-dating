// apps/api/test/seed.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageFrom } from "@qup-dating/shared/schemas";
import { buildSeedData, distanceKm, OSLO, TEST_EMAIL } from "../src/lib/seedData.js";
import { clearSeed, insertSeed } from "../src/lib/seedStore.js";
import { cloudinaryConfigured, deleteSeedPhotos, SEED_FOLDER, uploadSeedPhotos } from "../src/lib/seedPhotos.js";

const now = new Date("2026-12-17T12:00:00Z");
const cdn = (f) => `https://res.cloudinary.com/demo/image/upload/qup-dating/seed/${f}`;
const photos = { "profile-1.jpg": cdn("profile-1"), "profile-2.jpg": cdn("profile-2"), "profile-3.jpg": cdn("profile-3") };
const data = buildSeedData({ now, photos });
const iso = (d) => d.toISOString().slice(0, 10);
const age = (u) => ageFrom(iso(u.birthDate), now);

test("50 people plus the test account, unique emails, everyone 18+", () => {
  assert.equal(data.users.length, 51);
  assert.equal(data.users[0].email, TEST_EMAIL);
  assert.equal(new Set(data.users.map((u) => u.email)).size, 51);
  for (const u of data.users) assert.ok(age(u) >= 18, `${u.name} is ${age(u)}`);
  assert.ok(data.users.some((u) => u.gender === "nonbinary"));
});

test("the same seed gives the same data", () => {
  assert.deepEqual(buildSeedData({ now, photos }), buildSeedData({ now, photos }));
});

test("everyone who likes the test account shows up in its Discover", () => {
  const me = data.users[0];
  const likers = data.likes.filter((l) => l.to === 0 && !data.matches[0].users.includes(l.from)).map((l) => data.users[l.from]);
  assert.equal(likers.length, 8);
  for (const p of likers) {
    assert.ok(me.interestedIn.includes(p.gender), `${p.name} gender`);
    assert.ok(p.interestedIn.includes(me.gender), `${p.name} interestedIn`);
    assert.ok(age(p) >= me.ageMin && age(p) <= me.ageMax, `${p.name} age`);
    assert.ok(distanceKm(OSLO, p.location) <= me.maxDistanceKm, `${p.name} distance`);
  }
});

test("some people live outside 50 km, so the distance filter has something to hide", () => {
  assert.ok(data.users.some((u) => distanceKm(OSLO, u.location) > 50));
});

test("one ready match with a chat that both people wrote in", () => {
  const [m] = data.matches;
  assert.equal(m.users[0], 0);
  assert.ok(data.likes.some((l) => l.from === 0 && l.to === m.users[1]));
  assert.ok(data.likes.some((l) => l.from === m.users[1] && l.to === 0));
  assert.deepEqual(new Set(m.messages.map((x) => x.from)), new Set(m.users));
  assert.ok(m.messages.every((x, i, all) => i === 0 || x.createdAt > all[i - 1].createdAt));
});

test("photos come from the given URLs (e.g. Cloudinary), and none without them", () => {
  for (const name of Object.keys(photos)) assert.ok(data.users.some((u) => u.photos[0] === photos[name]), name);
  assert.ok(buildSeedData({ now }).users.every((u) => u.photos.length === 0));
  // A missing photo just means no photo for those people
  assert.ok(buildSeedData({ now, photos: { "profile-3.jpg": "x" } }).users.every((u) => u.photos.length === 0 || u.photos[0] === "x"));
});

// ---- Database code, with stand-in models that record what they are asked to do

function fakeModels(seedIds = ["s1", "s2"], matchIds = ["m1"]) {
  const calls = [];
  const deleter = (name) => ({
    deleteMany: async (q) => (calls.push([name, q]), { deletedCount: 3 }),
  });
  return {
    calls,
    User: { find: () => ({ distinct: async () => seedIds }), ...deleter("User") },
    Match: { find: (q) => (calls.push(["Match.find", q]), { distinct: async () => matchIds }), ...deleter("Match") },
    Like: deleter("Like"),
    Message: deleter("Message"),
    Block: deleter("Block"),
    Report: deleter("Report"),
  };
}

test("clearSeed deletes seed users and everything they touched, in both directions", async () => {
  const m = fakeModels();
  const r = await clearSeed(m);
  const q = Object.fromEntries(m.calls);
  assert.deepEqual(q["Match.find"], { users: { $in: ["s1", "s2"] } });
  assert.deepEqual(q.Message, { $or: [{ match: { $in: ["m1"] } }, { from: { $in: ["s1", "s2"] } }] });
  assert.deepEqual(q.Match, { _id: { $in: ["m1"] } });
  assert.deepEqual(q.Like, { $or: [{ from: { $in: ["s1", "s2"] } }, { to: { $in: ["s1", "s2"] } }] });
  assert.deepEqual(q.Block, { $or: [{ from: { $in: ["s1", "s2"] } }, { to: { $in: ["s1", "s2"] } }] });
  assert.deepEqual(q.Report, { $or: [{ from: { $in: ["s1", "s2"] } }, { about: { $in: ["s1", "s2"] } }] });
  assert.deepEqual(q.User, { _id: { $in: ["s1", "s2"] } });
  assert.equal(r.users, 3);
});

test("clearSeed does nothing when there is no seed data", async () => {
  const m = fakeModels([]);
  assert.equal((await clearSeed(m)).users, 0);
  assert.equal(m.calls.length, 0);
});

test("insertSeed marks every user as seed and stores GeoJSON locations", async () => {
  const stored = {};
  let n = 0;
  const models = {
    User: { insertMany: async (docs) => (stored.users = docs).map(() => ({ _id: `u${n++}` })) },
    Like: { insertMany: async (docs) => (stored.likes = docs) },
    Match: { create: async (doc) => ((stored.match = doc), { _id: "m1" }) },
    Message: { insertMany: async (docs, opts) => ((stored.messages = docs), (stored.messageOpts = opts)) },
  };
  const r = await insertSeed(models, data, "hash");
  assert.equal(r.users, 51);
  assert.ok(stored.users.every((u) => u.seed === true && u.passwordHash === "hash"));
  assert.deepEqual(stored.users[0].location, { type: "Point", coordinates: [OSLO.lng, OSLO.lat] });
  assert.ok(stored.likes.every((l) => l.from.startsWith("u") && l.to.startsWith("u")));
  assert.match(stored.match.pairKey, /^u\d+:u\d+$/);
  assert.equal(stored.messageOpts.timestamps, false);
  assert.ok(stored.messages.every((x) => x.match === "m1"));
});

// ---- Cloudinary, with a stand-in client

test("cloudinaryConfigured accepts CLOUDINARY_URL or the three separate variables", () => {
  assert.equal(cloudinaryConfigured({}), false);
  assert.equal(cloudinaryConfigured({ CLOUDINARY_URL: "cloudinary://k:s@demo" }), true);
  assert.equal(cloudinaryConfigured({ CLOUDINARY_CLOUD_NAME: "demo", CLOUDINARY_API_KEY: "k" }), false);
  assert.equal(cloudinaryConfigured({ CLOUDINARY_CLOUD_NAME: "demo", CLOUDINARY_API_KEY: "k", CLOUDINARY_API_SECRET: "s" }), true);
});

test("uploadSeedPhotos puts every photo in the seed folder, overwriting, and maps names to URLs", async () => {
  const uploads = [];
  const fake = {
    uploader: { upload: async (file, opts) => (uploads.push([file, opts]), { public_id: opts.public_id, version: 7 }) },
    url: (id, opts) => `https://cdn/${id}?v=${opts.version}&secure=${opts.secure}`,
  };
  const urls = await uploadSeedPhotos(fake, ["/x/seed-photos/profile-1.jpg", "/x/seed-photos/profile-3.png"]);
  assert.deepEqual(urls, {
    "profile-1.jpg": `https://cdn/${SEED_FOLDER}/profile-1?v=7&secure=true`,
    "profile-3.png": `https://cdn/${SEED_FOLDER}/profile-3?v=7&secure=true`,
  });
  for (const [, opts] of uploads) {
    assert.ok(opts.public_id.startsWith(`${SEED_FOLDER}/`));
    assert.equal(opts.asset_folder, SEED_FOLDER);
    assert.equal(opts.overwrite, true);
  }
});

test("deleteSeedPhotos deletes by the seed prefix, follows pages, then removes the folder", async () => {
  const calls = [];
  const pages = [{ deleted: { a: "deleted", b: "deleted" }, next_cursor: "c1" }, { deleted: { c: "deleted" } }];
  const fake = {
    api: {
      delete_resources_by_prefix: async (prefix, opts) => (calls.push(["prefix", prefix, opts]), pages.shift()),
      delete_folder: async (folder) => calls.push(["folder", folder]),
    },
  };
  assert.equal(await deleteSeedPhotos(fake), 3);
  assert.deepEqual(calls, [
    ["prefix", `${SEED_FOLDER}/`, {}],
    ["prefix", `${SEED_FOLDER}/`, { next_cursor: "c1" }],
    ["folder", SEED_FOLDER],
  ]);
});

test("the real Cloudinary SDK has the functions the seed scripts call", async () => {
  const { v2 } = await import("cloudinary");
  for (const fn of [v2.uploader.upload, v2.url, v2.api.delete_resources_by_prefix, v2.api.delete_folder]) assert.equal(typeof fn, "function");
});
