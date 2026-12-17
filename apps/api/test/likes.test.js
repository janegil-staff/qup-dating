// apps/api/test/likes.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { likeSchema, SUPER_LIKES_PER_DAY } from "@qup-dating/shared/schemas";
import { createApp } from "../src/app.js";
import { kmBetween, sortReceived, superLikesLeft } from "../src/lib/likes.js";

test("super likes: three a day, never below zero", () => {
  assert.equal(SUPER_LIKES_PER_DAY, 3);
  assert.deepEqual([0, 1, 3, 7].map(superLikesLeft), [3, 2, 0, 0]);
  assert.ok(likeSchema.safeParse({ to: "a".repeat(24), action: "superlike" }).success);
  assert.ok(!likeSchema.safeParse({ to: "a".repeat(24), action: "love" }).success);
});

test("Likes You puts super likes first, then the newest", () => {
  const sorted = sortReceived([
    { id: 1, action: "like", updatedAt: "2026-12-17T10:00:00Z" },
    { id: 2, action: "superlike", updatedAt: "2026-12-10T10:00:00Z" },
    { id: 3, action: "like", updatedAt: "2026-12-17T12:00:00Z" },
    { id: 4, action: "superlike", updatedAt: "2026-12-16T10:00:00Z" },
  ]);
  assert.deepEqual(sorted.map((l) => l.id), [4, 2, 3, 1]);
});

test("kmBetween gives whole kilometres, at least 1, and nothing without a location", () => {
  assert.equal(kmBetween([10.75, 59.91], [10.75, 59.91]), 1);
  assert.equal(kmBetween([10.75, 59.91], [5.32, 60.39]), 305); // Oslo → Bergen
  assert.equal(kmBetween(undefined, [10.75, 59.91]), null);
});

let server;
let base;
before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

test("likes routes need a session", async () => {
  for (const [method, path] of [["GET", "/likes/received"], ["POST", "/likes"], ["DELETE", `/likes/${"a".repeat(24)}`]]) {
    assert.equal((await fetch(`${base}${path}`, { method })).status, 401, `${method} ${path}`);
  }
});
