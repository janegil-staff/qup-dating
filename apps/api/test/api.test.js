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
  for (const path of ["/auth/me", "/discover", "/discover/picks", "/matches", "/matches/unread", "/calls/incoming"]) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 401, path);
  }
});

test("confirming the email needs a session, and the code is checked before anything else", async () => {
  assert.equal((await post("/auth/verify-email", { code: "123456" })).status, 401);
  assert.equal((await post("/auth/resend-code", {})).status, 401);
});

test("account settings and unmatch need a session", async () => {
  for (const path of ["/account/password", "/account/email", "/account/email/confirm", "/account/export-email", "/matches/abc/unmatch", "/matches/abc/call", "/calls/abc/accept", "/calls/abc/end"]) {
    assert.equal((await post(path, {})).status, 401, path);
  }
  assert.equal((await fetch(`${base}/account/export`)).status, 401);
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

test("profiles carry prompts, interests and basics to the apps", async () => {
  const { publicProfile } = await import("../src/lib/serialize.js");
  const p = publicProfile({
    _id: "u1",
    name: "Kari",
    birthDate: new Date("1990-01-01"),
    photos: [{ url: "https://img/1.jpg" }],
    prompts: [{ key: "perfectSunday", answer: "Ski og kakao", _id: "ignored" }],
    interests: ["skiing", "coffee"],
    heightCm: 172,
    job: "Nurse",
    goal: "longTerm",
    languages: ["nb", "en"],
  });
  assert.deepEqual(p.prompts, [{ key: "perfectSunday", answer: "Ski og kakao" }]);
  assert.deepEqual([p.interests, p.heightCm, p.job, p.goal, p.languages], [["skiing", "coffee"], 172, "Nurse", "longTerm", ["nb", "en"]]);
  const empty = publicProfile({ _id: "u2", name: "Ola", birthDate: new Date("1990-01-01") });
  assert.deepEqual([empty.prompts, empty.interests, empty.heightCm, empty.job, empty.goal, empty.languages], [[], [], null, "", null, []]);
});

test("the worldwide setting reaches the apps", async () => {
  const { privateProfile } = await import("../src/lib/serialize.js");
  const base = { _id: "u1", name: "Kari", email: "k@example.com", birthDate: new Date("1990-01-01"), maxDistanceKm: 50 };
  assert.equal(privateProfile({ ...base, worldwide: true }).worldwide, true);
  assert.equal(privateProfile(base).worldwide, false);
});

test("photos stored as plain URLs by older seed data still load (the match screen showed no photo)", async () => {
  const { User } = await import("../src/models/User.js");
  const { publicProfile } = await import("../src/lib/serialize.js");
  const raw = { _id: "6761a2b3c4d5e6f708192a3b", email: "a@b.no", name: "Aisha", passwordHash: "x", birthDate: new Date("1986-01-01") };
  const legacy = User.hydrate({ ...raw, photos: ["https://img/1.jpg", { url: "https://img/2.jpg", publicId: "p2" }] });
  assert.deepEqual(publicProfile(legacy).photos, ["https://img/1.jpg", "https://img/2.jpg"]);
  assert.equal(legacy.photos[1].publicId, "p2");
  assert.deepEqual(publicProfile(User.hydrate({ ...raw, photos: [] })).photos, []);
});
