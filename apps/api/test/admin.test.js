// apps/api/test/admin.test.js
// Moderation: the pure helpers, who may use /api/admin, and what a ban does to signing in.
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Report } from "../src/models/Report.js";
import { signToken } from "../src/lib/token.js";
import { requireAdmin } from "../src/middleware/auth.js";
import { conversationView, personCard, personDetail, reportView, resolution, resolvedScope } from "../src/lib/moderation.js";

const ADMIN = "a".repeat(24);
const MEMBER = "b".repeat(24);
const BANNED = "c".repeat(24);
const REPORT = "d".repeat(24);

const person = (id, extra = {}) => ({
  _id: id,
  name: `User ${id[0]}`,
  email: `${id[0]}@example.com`,
  birthDate: new Date("1990-06-01T00:00:00Z"),
  photos: [{ url: "https://img/1.jpg", publicId: "x" }, { url: "https://img/2.jpg" }],
  role: "user",
  bannedAt: null,
  ...extra,
});

// ---- Helpers

test("personCard and personDetail give admins what they need, and nothing for a deleted account", () => {
  const u = person(MEMBER, { bio: "Hei", gender: "man", createdAt: new Date("2026-01-01"), banReason: null });
  assert.deepEqual(personCard(u), { id: MEMBER, name: "User b", email: "b@example.com", photo: "https://img/1.jpg", banned: false });
  const d = personDetail(u);
  assert.deepEqual(d.photos, ["https://img/1.jpg", "https://img/2.jpg"]);
  assert.equal(d.gender, "man");
  assert.ok(d.age >= 36);
  assert.equal(personCard(person(BANNED, { bannedAt: new Date() })).banned, true);
  assert.equal(personCard(null), null);
  assert.equal(personDetail(undefined), null);
});

test("reportView marks deleted accounts instead of failing", () => {
  const people = new Map([[MEMBER, person(MEMBER)]]);
  const v = reportView({ _id: REPORT, from: MEMBER, about: BANNED, reason: "spam", status: "open", createdAt: new Date() }, people, { openAboutCount: 2 });
  assert.equal(v.from.name, "User b");
  assert.deepEqual(v.about, { id: BANNED, deleted: true });
  assert.equal(v.details, "");
  assert.equal(v.handledBy, null);
  assert.equal(v.openAboutCount, 2);
});

test("conversationView is oldest first and says who wrote what", () => {
  const msgs = [
    { _id: "m2", from: BANNED, text: "second", createdAt: new Date("2026-12-17T10:05:00Z") },
    { _id: "m1", from: MEMBER, text: "first", createdAt: new Date("2026-12-17T10:00:00Z") },
  ];
  const c = conversationView({ createdAt: new Date("2026-12-16"), endedAt: null }, msgs, MEMBER);
  assert.deepEqual(c.messages.map((m) => [m.text, m.by]), [["first", "reporter"], ["second", "reported"]]);
  assert.equal(conversationView(null, [], MEMBER), null);
});

test("dismissing closes one report; photos or ban close every open report about the person", () => {
  const report = { _id: REPORT, about: BANNED };
  assert.deepEqual(resolvedScope("dismiss", report), { _id: REPORT, status: "open" });
  assert.deepEqual(resolvedScope("photos", report), { about: BANNED, status: "open" });
  assert.deepEqual(resolvedScope("ban", report), { about: BANNED, status: "open" });

  const now = new Date("2026-12-17T12:00:00Z");
  assert.deepEqual(resolution("dismiss", ADMIN, "  ", now), { status: "dismissed", action: "dismiss", note: null, handledBy: ADMIN, handledAt: now });
  assert.equal(resolution("ban", ADMIN, " Repeated harassment ", now).status, "actioned");
  assert.equal(resolution("ban", ADMIN, " Repeated harassment ", now).note, "Repeated harassment");
});

test("requireAdmin lets admins through and stops everyone else", () => {
  let passed = false;
  requireAdmin({ user: { role: "admin" } }, {}, () => (passed = true));
  assert.ok(passed);
  assert.throws(() => requireAdmin({ user: { role: "user" } }, {}, () => {}), (e) => e.status === 403);
  assert.throws(() => requireAdmin({}, {}, () => {}), (e) => e.status === 403);
});

// ---- HTTP, with the database calls replaced by stand-ins

let server;
let base;
const originals = { findById: User.findById, findOne: User.findOne, reportFindById: Report.findById };
let hash;

before(async () => {
  hash = await bcrypt.hash("secret123", 4);
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
afterEach(() => {
  User.findById = originals.findById;
  User.findOne = originals.findOne;
  Report.findById = originals.reportFindById;
});

const users = {
  [ADMIN]: person(ADMIN, { role: "admin" }),
  [MEMBER]: person(MEMBER),
  [BANNED]: person(BANNED, { bannedAt: new Date(), passwordHash: "" }),
};
const signedInAs = () => {
  User.findById = async (id) => users[String(id)] ?? null;
};
const call = (method, path, as, body) =>
  fetch(`${base}${path}`, {
    method,
    headers: { ...(as ? { Authorization: `Bearer ${signToken(as)}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });

test("every admin route needs a session", async () => {
  for (const [method, path] of [["GET", "/admin/summary"], ["GET", "/admin/reports"], ["GET", `/admin/reports/${REPORT}`], ["POST", `/admin/reports/${REPORT}/resolve`], ["POST", `/admin/users/${MEMBER}/unban`], ["GET", "/admin/photos"], ["POST", "/admin/photos"], ["GET", "/admin/test-error"], ["GET", "/admin/seed"], ["POST", "/admin/seed"], ["GET", "/admin/users"], ["GET", `/admin/users/${MEMBER}`], ["POST", `/admin/users/${MEMBER}/ban`], ["POST", `/admin/users/${MEMBER}/role`], ["DELETE", `/admin/users/${MEMBER}`]]) {
    const res = await call(method, path);
    assert.equal(res.status, 401, path);
  }
});

test("signed-in people who aren't admins get 403", async () => {
  signedInAs();
  const res = await call("GET", "/admin/reports", MEMBER);
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { error: "errors.generic" });
  signedInAs();
  assert.equal((await call("GET", "/admin/test-error", MEMBER)).status, 403, "only admins can make the test error");
  signedInAs();
  assert.equal((await call("POST", "/admin/seed", MEMBER, { action: "clear" })).status, 403, "only admins can add or remove test profiles");
  for (const [method, path, body] of [["GET", "/admin/users"], ["POST", `/admin/users/${ADMIN}/role`, { role: "user" }], ["DELETE", `/admin/users/${ADMIN}`]]) {
    signedInAs();
    assert.equal((await call(method, path, MEMBER, body)).status, 403, `${method} ${path}`);
  }
});

test("a banned account is shut out of everything, with its own message", async () => {
  signedInAs();
  for (const path of ["/auth/me", "/discover", "/matches"]) {
    const res = await call("GET", path, BANNED);
    assert.equal(res.status, 403, path);
    assert.deepEqual(await res.json(), { error: "errors.banned" });
  }
});

test("a banned account can't sign in, even with the right password", async () => {
  User.findOne = () => ({ select: async () => ({ ...users[BANNED], passwordHash: hash }) });
  const res = await fetch(`${base}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "c@example.com", password: "secret123" }) });
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { error: "errors.banned" });
});

test("resolve checks the action, the id, and that the report is still open", async () => {
  signedInAs();
  assert.equal((await call("POST", `/admin/reports/${REPORT}/resolve`, ADMIN, { action: "delete-everything" })).status, 400);
  assert.equal((await call("POST", "/admin/reports/not-an-id/resolve", ADMIN, { action: "dismiss" })).status, 404);

  Report.findById = async () => null;
  assert.equal((await call("POST", `/admin/reports/${REPORT}/resolve`, ADMIN, { action: "dismiss" })).status, 404);

  Report.findById = async () => ({ _id: REPORT, about: MEMBER, status: "dismissed" });
  assert.equal((await call("POST", `/admin/reports/${REPORT}/resolve`, ADMIN, { action: "ban" })).status, 409);
});

test("admins can't ban or strip their own account", async () => {
  signedInAs();
  Report.findById = async () => ({ _id: REPORT, about: ADMIN, status: "open" });
  assert.equal((await call("POST", `/admin/reports/${REPORT}/resolve`, ADMIN, { action: "ban" })).status, 400);
});

test("the admin flag reaches the website through /auth/me", async () => {
  signedInAs();
  assert.equal((await (await call("GET", "/auth/me", ADMIN)).json()).user.isAdmin, true);
  assert.equal((await (await call("GET", "/auth/me", MEMBER)).json()).user.isAdmin, false);
});

// ---- Admin → Users

test("admins can't ban, demote or delete themselves, nor ban or delete another admin", async () => {
  const OTHER_ADMIN = "e".repeat(24);
  const all = { ...users, [OTHER_ADMIN]: person(OTHER_ADMIN, { role: "admin" }) };
  const saved = User.findById;
  // findById as the API uses it: awaited directly (sign-in check) or with .select()
  User.findById = (id) => {
    const u = all[String(id)] ?? null;
    return Object.assign(Promise.resolve(u), { select: async () => u, lean: async () => u });
  };
  try {
    assert.equal((await call("POST", `/admin/users/${ADMIN}/ban`, ADMIN, { reason: "spam" })).status, 400, "ban yourself");
    assert.equal((await call("POST", `/admin/users/${ADMIN}/role`, ADMIN, { role: "user" })).status, 400, "demote yourself");
    assert.equal((await call("DELETE", `/admin/users/${ADMIN}`, ADMIN)).status, 400, "delete yourself");
    assert.equal((await call("POST", `/admin/users/${OTHER_ADMIN}/ban`, ADMIN, { reason: "spam" })).status, 409, "ban an admin");
    assert.equal((await call("DELETE", `/admin/users/${OTHER_ADMIN}`, ADMIN)).status, 409, "delete an admin");
    assert.equal((await call("POST", `/admin/users/${MEMBER}/ban`, ADMIN, { reason: "rude" })).status, 400, "only report reasons");
    assert.equal((await call("POST", `/admin/users/${MEMBER}/role`, ADMIN, { role: "owner" })).status, 400, "only admin or user");
    assert.equal((await call("GET", "/admin/users/not-an-id", ADMIN)).status, 404);
  } finally {
    User.findById = saved;
  }
});
