// apps/api/test/api.test.js
// Runs without a database: checks validation, auth and error format.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { roundCoordinate } from "../src/controllers/profileController.js";

let server;
let base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

const post = (path, body) =>
  fetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("health", async () => {
  const res = await fetch(`${base}/health`);
  assert.deepEqual(await res.json(), { ok: true });
});

test("register rejects under-18 with a translation key", async () => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - 17);
  const res = await post("/auth/register", { name: "Ola", email: "ola@example.com", password: "secret123", birthDate: d.toISOString().slice(0, 10) });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "errors.mustBe18", field: "birthDate" });
});

test("login rejects a bad email before touching the database", async () => {
  const res = await post("/auth/login", { email: "not-an-email", password: "x" });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "errors.invalidEmail");
});

test("protected routes need a session", async () => {
  for (const path of ["/auth/me", "/discover", "/matches"]) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 401, path);
  }
});

test("unknown routes give the same error shape", async () => {
  const res = await fetch(`${base}/nope`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "errors.generic" });
});

test("locations are stored rounded to about 1 km", () => {
  assert.equal(roundCoordinate(59.913868), 59.91);
  assert.equal(roundCoordinate(10.752245), 10.75);
  assert.equal(roundCoordinate(-33.868819), -33.87);
  assert.equal(roundCoordinate(0.005), 0.01);
});
