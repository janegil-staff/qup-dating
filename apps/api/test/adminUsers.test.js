// apps/api/test/adminUsers.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { pageOf, userQuery, userRow, userView } from "../src/lib/adminUsers.js";

test("search matches name or email, case-insensitive, with special characters taken literally", () => {
  const q = userQuery({ q: "  Ann.Lee+1 " });
  assert.equal(q.$or.length, 2);
  const like = q.$or[0].name;
  assert.ok(like.test("ann.lee+1@x.com"));
  assert.ok(!like.test("annXlee+1"), "the dot is a dot");
  assert.equal(q.seed, undefined, "All includes test profiles");
});

test("filters: admins, banned, verified, unconfirmed and test profiles", () => {
  assert.deepEqual(userQuery({ filter: "admins" }), { role: "admin", seed: { $ne: true } });
  assert.deepEqual(userQuery({ filter: "banned" }), { bannedAt: { $ne: null }, seed: { $ne: true } });
  assert.deepEqual(userQuery({ filter: "verified" }), { "verification.status": "approved", seed: { $ne: true } });
  assert.deepEqual(userQuery({ filter: "unconfirmed" }), { emailVerified: false, seed: { $ne: true } });
  assert.deepEqual(userQuery({ filter: "test" }), { seed: true });
  assert.deepEqual(userQuery(), {});
});

test("pages stay between the first and the last", () => {
  assert.deepEqual(pageOf("3", 120), { page: 3, pages: 3 });
  assert.deepEqual(pageOf("9", 120), { page: 3, pages: 3 });
  assert.deepEqual(pageOf("-2", 120), { page: 1, pages: 3 });
  assert.deepEqual(pageOf("x", 0), { page: 1, pages: 1 });
});

test("a row and the detail say who someone is and how they sign in", () => {
  const u = {
    _id: "a".repeat(24),
    name: "Ann",
    email: "ann@x.com",
    birthDate: new Date("1990-01-01"),
    gender: "woman",
    photos: [{ url: "https://img/1.jpg" }],
    role: "admin",
    verification: { status: "approved" },
    emailVerified: false,
    seed: false,
    bannedAt: null,
    passwordSet: false,
    googleId: "g1",
    place: { name: "Oslo", country: "Norway" },
    createdAt: new Date("2026-12-01"),
  };
  const row = userRow(u);
  assert.equal(row.admin, true);
  assert.equal(row.verified, true);
  assert.equal(row.emailConfirmed, false);
  assert.equal(row.photo, "https://img/1.jpg");
  const view = userView(u, { matches: 2 });
  assert.deepEqual(view.signIn, ["google"]);
  assert.equal(view.place, "Oslo, Norway");
  assert.deepEqual(view.stats, { matches: 2 });
  assert.deepEqual(userView({ ...u, googleId: null, appleId: "a1", passwordSet: true }).signIn, ["email", "apple"]);
});
