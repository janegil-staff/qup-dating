// apps/api/test/seedJob.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { createJobRunner } from "../src/lib/seedJob.js";
import { clearSeedData, seedDatabase } from "../src/lib/seedRunner.js";

const tick = () => new Promise((r) => setTimeout(r, 0));

test("a job reports its progress, then its result; only one runs at a time", async () => {
  const jobs = createJobRunner();
  let finish;
  assert.equal(jobs.status(), null);
  assert.equal(
    jobs.start("seed", (progress) => {
      progress("photos", 3, 50);
      return new Promise((r) => (finish = r));
    }),
    true
  );
  await tick();
  assert.equal(jobs.running(), true);
  assert.deepEqual([jobs.status().step, jobs.status().done, jobs.status().total], ["photos", 3, 50]);
  assert.equal(jobs.start("clear", async () => {}), false); // busy

  finish({ profiles: 50 });
  await tick();
  assert.equal(jobs.status().state, "done");
  assert.deepEqual(jobs.status().result, { profiles: 50 });
  assert.ok(jobs.status().finishedAt);
  assert.equal(jobs.start("clear", async () => ({ users: 51 })), true); // free again
});

test("a failed job keeps the message for the admin page", async () => {
  const jobs = createJobRunner();
  jobs.start("seed", async () => {
    throw new Error("This database has 300 real accounts");
  });
  await tick();
  await tick();
  assert.equal(jobs.status().state, "failed");
  assert.match(jobs.status().error, /300 real accounts/);
  assert.equal(jobs.running(), false);
});

test("seeding needs Cloudinary and refuses a database with real users", async () => {
  const saved = { url: process.env.CLOUDINARY_URL };
  try {
    delete process.env.CLOUDINARY_URL;
    await assert.rejects(seedDatabase({}, {}), /Cloudinary/);

    process.env.CLOUDINARY_URL = "cloudinary://key:secret@demo";
    const User = { countDocuments: async () => 26, exists: async () => false };
    await assert.rejects(seedDatabase({ User }, {}), /looks like production/);
  } finally {
    if (saved.url === undefined) delete process.env.CLOUDINARY_URL;
    else process.env.CLOUDINARY_URL = saved.url;
  }
});

test("clearing without Cloudinary removes the database part only", async () => {
  const saved = process.env.CLOUDINARY_URL;
  delete process.env.CLOUDINARY_URL;
  try {
    const User = { find: () => ({ distinct: async () => [] }) };
    assert.deepEqual(await clearSeedData({ User }, {}), { users: 0, likes: 0, matches: 0, messages: 0, blocks: 0, reports: 0, photos: 0 });
  } finally {
    if (saved !== undefined) process.env.CLOUDINARY_URL = saved;
  }
});
