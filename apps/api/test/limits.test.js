// apps/api/test/limits.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { limits, perUserKey } from "../src/middleware/limits.js";

test("limits count per signed-in person, not per IP", () => {
  assert.equal(perUserKey({ user: { _id: "u1" }, ip: "1.2.3.4" }), "u:u1");
  assert.notEqual(perUserKey({ user: { _id: "u1" }, ip: "1.2.3.4" }), perUserKey({ user: { _id: "u2" }, ip: "1.2.3.4" }));
  assert.ok(perUserKey({ ip: "1.2.3.4" }).includes("1.2.3.4"), "without a session it falls back to the IP");
});

test("messages, calls, likes and reports are limited", () => {
  for (const name of ["messages", "reactions", "calls", "likes", "reports", "blocks", "profile"]) assert.equal(typeof limits[name], "function", name);
});

test("over the limit: 429 with errors.tooMany, and others on the same IP can go on", async () => {
  const app = express();
  app.use((req, res, next) => ((req.user = { _id: req.get("x-user") }), next()));
  const limiter = rateLimit({ windowMs: 60_000, limit: 2, keyGenerator: perUserKey, message: { error: "errors.tooMany" } });
  app.post("/x", limiter, (req, res) => res.json({ ok: true }));
  const server = app.listen(0);
  const url = `http://127.0.0.1:${server.address().port}/x`;
  const send = (user) => fetch(url, { method: "POST", headers: { "x-user": user } });
  try {
    assert.equal((await send("anna")).status, 200);
    assert.equal((await send("anna")).status, 200);
    const third = await send("anna");
    assert.equal(third.status, 429);
    assert.deepEqual(await third.json(), { error: "errors.tooMany" });
    assert.equal((await send("bo")).status, 200, "Bo has his own count");
  } finally {
    server.close();
  }
});
