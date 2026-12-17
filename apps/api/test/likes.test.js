// apps/api/test/likes.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { likeSchema, SUPER_LIKES_PER_DAY } from "@qup-dating/shared/schemas";
import { createApp } from "../src/app.js";
import { kmBetween, openingMessages, quoteFor, sortReceived, superLikesLeft } from "../src/lib/likes.js";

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

test("a like can point at one prompt or photo, with a short comment; a pass can't", () => {
  const to = "a".repeat(24);
  assert.ok(likeSchema.safeParse({ to, action: "like", about: { prompt: "perfectSunday" }, comment: "Same! Which café?" }).success);
  assert.ok(likeSchema.safeParse({ to, action: "superlike", about: { photo: 2 } }).success);
  assert.ok(!likeSchema.safeParse({ to, action: "like", about: { prompt: "madeUp" } }).success);
  assert.ok(!likeSchema.safeParse({ to, action: "like", about: { photo: 9 } }).success);
  assert.ok(!likeSchema.safeParse({ to, action: "like", about: { prompt: "geekOut", photo: 1 } }).success, "one thing at a time");
  assert.ok(!likeSchema.safeParse({ to, action: "like", comment: "x".repeat(141) }).success);
  assert.ok(!likeSchema.safeParse({ to, action: "pass", comment: "nope" }).success);
});

test("quoteFor copies what was liked from their profile, or says it's gone", () => {
  const person = { prompts: [{ key: "perfectSunday", answer: "Ski og kakao" }], photos: [{ url: "https://img/1.jpg" }, "https://img/2.jpg"] };
  assert.deepEqual(quoteFor(person, { prompt: "perfectSunday" }), { prompt: "perfectSunday", answer: "Ski og kakao" });
  assert.deepEqual(quoteFor(person, { photo: 1 }), { photo: "https://img/2.jpg" });
  assert.equal(quoteFor(person, { prompt: "geekOut" }), null);
  assert.equal(quoteFor(person, { photo: 4 }), null);
  assert.equal(quoteFor(person, undefined), null);
});

test("a new match starts with both people's comments, oldest first; plain likes add nothing", () => {
  const likes = [
    { from: "b", quote: { photo: "https://img/2.jpg" }, comment: "", updatedAt: new Date("2026-12-17T12:00:00Z") },
    { from: "a", quote: { prompt: "perfectSunday", answer: "Ski og kakao" }, comment: "Kakao er undervurdert", updatedAt: new Date("2026-12-17T10:00:00Z") },
    { from: "c", updatedAt: new Date("2026-12-17T11:00:00Z") },
  ];
  const msgs = openingMessages(likes, "m1");
  assert.deepEqual(msgs.map((m) => [m.from, m.kind, m.text]), [["a", "reply", "Kakao er undervurdert"], ["b", "reply", ""]]);
  assert.deepEqual(msgs[0].quote, { prompt: "perfectSunday", answer: "Ski og kakao", photo: undefined });
  assert.equal(msgs[0].createdAt.toISOString(), "2026-12-17T10:00:00.000Z", "keeps the time of the like");
  assert.equal(msgs[1].match, "m1");
  assert.deepEqual(openingMessages([{ from: "a", updatedAt: new Date() }], "m1"), []);
});
