// apps/api/test/seed.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageFrom } from "@qup-dating/shared/schemas";
import { buildSeedData, distanceKm, OSLO, TEST_EMAIL } from "../src/lib/seedData.js";
import { clearSeed, insertSeed } from "../src/lib/seedStore.js";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { cloudinaryConfigured, deleteSeedPhotos, findSeedPhotos, SEED_FOLDER, uploadSeedPhotos } from "../src/lib/seedPhotos.js";

const now = new Date("2026-12-17T12:00:00Z");
const cdn = (g, i) => `https://res.cloudinary.com/demo/image/upload/qup-dating/seed/${g}/${i}`;
const list = (g, n) => Array.from({ length: n }, (_, i) => cdn(g, i + 1));
const photos = { woman: list("women", 20), man: list("men", 20), nonbinary: list("nonbinary", 10) };
const data = buildSeedData({ now, photos });
const iso = (d) => d.toISOString().slice(0, 10);
const age = (u) => ageFrom(iso(u.birthDate), now);

test("20 women + 20 men + 10 non-binary photos give 50 profiles plus the test account", () => {
  assert.equal(data.users.length, 51);
  assert.equal(data.users.filter((u) => u.gender === "woman").length, 20);
  assert.equal(data.users.filter((u) => u.gender === "man").length, 21); // 20 + the test account
  assert.equal(data.users.filter((u) => u.gender === "nonbinary").length, 10);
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

test("every profile has exactly one photo, of their own gender, and every photo is used once", () => {
  const people = data.users.slice(1);
  assert.ok(people.every((u) => u.photos.length === 1));
  assert.deepEqual(new Set(people.map((u) => u.photos[0])), new Set([...photos.woman, ...photos.man, ...photos.nonbinary]));
  const folder = { woman: "/women/", man: "/men/", nonbinary: "/nonbinary/" };
  for (const u of people) assert.ok(u.photos[0].includes(folder[u.gender]), `${u.name} has a ${u.gender} photo`);
  assert.deepEqual(data.users[0].photos, []); // the test account doesn't use up a photo
});

test("few photos means few profiles, and the likes and match shrink to fit", () => {
  const small = buildSeedData({ now, photos: { woman: ["w1", "w2", "w3"], man: ["m1"] } });
  assert.equal(small.users.length, 5);
  assert.deepEqual(small.users.slice(1).map((u) => u.photos[0]), ["w1", "m1", "w2", "w3"]);
  assert.equal(small.matches.length, 1);
  assert.equal(small.likes.filter((l) => l.to === 0).length, 3); // 2 likers + the matched one
  const none = buildSeedData({ now, photos: { man: ["m1"] } });
  assert.equal(none.users.length, 2);
  assert.deepEqual([none.likes, none.matches], [[], []]);
});

test("more than one round of names gets letters, so names stay readable", () => {
  const many = buildSeedData({ now, photos: { woman: list("women", 30) } });
  const names = many.users.filter((u) => u.gender === "woman").map((u) => u.name);
  assert.equal(new Set(names).size, 30);
  assert.ok(names.includes("Ingrid B."));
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
    Block: { insertMany: async (docs) => (stored.blocks = docs) },
    Report: { insertMany: async (docs, opts) => ((stored.reports = docs), (stored.reportOpts = opts)) },
  };
  const r = await insertSeed(models, data, "hash");
  assert.equal(r.users, data.users.length);
  assert.ok(stored.users.every((u) => u.seed === true && u.passwordHash === "hash"));
  assert.deepEqual(stored.users[0].location, { type: "Point", coordinates: [OSLO.lng, OSLO.lat] });
  assert.ok(stored.likes.every((l) => l.from.startsWith("u") && l.to.startsWith("u")));
  assert.match(stored.match.pairKey, /^u\d+:u\d+$/);
  assert.equal(stored.messageOpts.timestamps, false);
  assert.ok(stored.messages.every((x) => x.match === "m1"));
  assert.equal(r.reports, 5);
  assert.equal(stored.reports.length, 5);
  assert.equal(stored.reportOpts.timestamps, false);
  assert.ok(stored.reports.every((x) => x.from.startsWith("u") && x.about.startsWith("u") && x.createdAt instanceof Date));
  assert.equal(stored.blocks.length, 5);
});

test("reports for the admin page: five open ones, about four people, never touching the test account's likes", () => {
  assert.equal(data.reports.length, 5);
  assert.equal(new Set(data.reports.map((r) => r.about)).size, 4);
  const busy = new Set([0, ...data.likes.flatMap((l) => [l.from, l.to])]);
  for (const r of data.reports) {
    assert.ok(!busy.has(r.from) && !busy.has(r.about), "reports stay away from the test account's people");
    assert.notEqual(r.from, r.about);
    assert.ok(data.blocks.some((b) => b.from === r.from && b.to === r.about), "the reporter blocked them");
  }
  // Two reports about the same man, the first with the chat that led to it
  const twice = data.reports.filter((r) => r.about === data.reports[0].about);
  assert.equal(twice.length, 2);
  assert.equal(data.users[twice[0].about].gender, "man");
  const chats = data.matches.filter((m) => m.endedAt);
  assert.equal(chats.length, 2);
  for (const m of chats) {
    assert.ok(m.messages.every((x) => m.users.includes(x.from)));
    assert.ok(m.messages.at(-1).createdAt <= m.endedAt, "the chat happened before the report");
  }
});

test("too few profiles gives no reports", () => {
  const small = buildSeedData({ now, photos: { woman: ["w1", "w2", "w3"], man: ["m1"] } });
  assert.deepEqual([small.reports, small.blocks], [[], []]);
});

// ---- Cloudinary, with a stand-in client

test("cloudinaryConfigured accepts CLOUDINARY_URL or the three separate variables", () => {
  assert.equal(cloudinaryConfigured({}), false);
  assert.equal(cloudinaryConfigured({ CLOUDINARY_URL: "cloudinary://k:s@demo" }), true);
  assert.equal(cloudinaryConfigured({ CLOUDINARY_CLOUD_NAME: "demo", CLOUDINARY_API_KEY: "k" }), false);
  assert.equal(cloudinaryConfigured({ CLOUDINARY_CLOUD_NAME: "demo", CLOUDINARY_API_KEY: "k", CLOUDINARY_API_SECRET: "s" }), true);
});

test("findSeedPhotos reads the gender folders in name order and skips duplicate images", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "seed-photos-"));
  for (const f of ["women", "men"]) mkdirSync(path.join(dir, f));
  writeFileSync(path.join(dir, "women", "b.jpg"), "image-b");
  writeFileSync(path.join(dir, "women", "a.jpg"), "image-a");
  writeFileSync(path.join(dir, "women", "notes.txt"), "not a photo");
  writeFileSync(path.join(dir, "men", "a-copy.png"), "image-a"); // same image as women/a.jpg
  writeFileSync(path.join(dir, "men", "c.webp"), "image-c");
  const { files, duplicates } = findSeedPhotos(dir);
  assert.deepEqual(files.woman.map((f) => path.basename(f)), ["a.jpg", "b.jpg"]);
  assert.deepEqual(files.man.map((f) => path.basename(f)), ["c.webp"]);
  assert.deepEqual(files.nonbinary, []); // folder missing is fine
  assert.equal(duplicates.length, 1);
  assert.match(duplicates[0][0], /a-copy\.png$/);
});

test("uploadSeedPhotos uploads per gender folder, overwriting, and keeps the order", async () => {
  const uploads = [];
  const fake = {
    uploader: { upload: async (file, opts) => (uploads.push([file, opts]), { public_id: opts.public_id, version: 7 }) },
    url: (id, opts) => `https://cdn/${id}?v=${opts.version}&secure=${opts.secure}`,
  };
  const progress = [];
  const urls = await uploadSeedPhotos(fake, { woman: ["/x/women/w1.jpg", "/x/women/w2.jpg"], man: ["/x/men/m1.png"], nonbinary: [] }, (d, t) => progress.push(`${d}/${t}`));
  assert.deepEqual(urls, {
    woman: [`https://cdn/${SEED_FOLDER}/women/w1?v=7&secure=true`, `https://cdn/${SEED_FOLDER}/women/w2?v=7&secure=true`],
    man: [`https://cdn/${SEED_FOLDER}/men/m1?v=7&secure=true`],
    nonbinary: [],
  });
  assert.deepEqual(progress, ["1/3", "2/3", "3/3"]);
  for (const [, opts] of uploads) {
    assert.ok(opts.public_id.startsWith(`${SEED_FOLDER}/`));
    assert.ok(opts.asset_folder.startsWith(SEED_FOLDER));
    assert.equal(opts.overwrite, true);
  }
});

test("deleteSeedPhotos deletes by the seed prefix, follows pages, then removes the folders", async () => {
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
    ["folder", `${SEED_FOLDER}/women`],
    ["folder", `${SEED_FOLDER}/men`],
    ["folder", `${SEED_FOLDER}/nonbinary`],
    ["folder", SEED_FOLDER],
  ]);
});

test("the real Cloudinary SDK has the functions the seed scripts call", async () => {
  const { v2 } = await import("cloudinary");
  for (const fn of [v2.uploader.upload, v2.url, v2.api.delete_resources_by_prefix, v2.api.delete_folder]) assert.equal(typeof fn, "function");
});

test("seed profiles are filled in: prompts, interests, goal and basics that pass validation", async () => {
  const { profileSchema } = await import("@qup-dating/shared/schemas");
  for (const u of data.users.slice(1)) {
    const { prompts, interests, goal, heightCm, job, languages } = u;
    assert.ok(prompts.length >= 2 && prompts.length <= 3, u.name);
    assert.ok(interests.length >= 3 && interests.length <= 6, u.name);
    const parsed = profileSchema.safeParse({ prompts, interests, goal, heightCm, job, languages });
    assert.ok(parsed.success, `${u.name}: ${JSON.stringify(parsed.error?.issues)}`);
    assert.ok(languages.includes(u.locale));
  }
  assert.ok(new Set(data.users.slice(1).map((u) => u.goal)).size >= 4, "a mix of goals");
  assert.deepEqual(data.users[0].prompts ?? [], [], "the test account starts empty, so the editor has something to show");
});

test("seeding refuses a database with real accounts (it looks like production)", async () => {
  const { refuseWithRealUsers } = await import("../scripts/seedGuard.js");
  const users = (n) => ({ countDocuments: async (q) => (assert.deepEqual(q, { seed: { $ne: true } }), n) });
  await refuseWithRealUsers(users(3), { force: false });
  await assert.rejects(refuseWithRealUsers(users(26), { force: false }), /looks like production/);
  await refuseWithRealUsers(users(500), { force: true });
});
