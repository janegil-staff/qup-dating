// apps/api/test/account.test.js
// Forgot/reset password, sessions signed out after a reset, email sending, and deleting an account.
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { deleteUserData } from "../src/lib/account.js";
import { sendMail } from "../src/lib/mail.js";
import { hashToken, newResetToken, resetEmail, resetLink, RESET_TTL_MS } from "../src/lib/passwordReset.js";
import { readToken, signRealtimeToken, signToken, verifyToken } from "../src/lib/token.js";
import { tFor } from "../src/lib/i18n.js";

const ME = "a".repeat(24);

// ---- Reset tokens and the email

test("reset tokens are random, only their hash is stored, and they last one hour", () => {
  const a = newResetToken(1_000);
  const b = newResetToken(1_000);
  assert.notEqual(a.token, b.token);
  assert.ok(a.token.length >= 40);
  assert.equal(a.hash, hashToken(a.token));
  assert.notEqual(a.hash, a.token);
  assert.equal(a.expires.getTime(), 1_000 + RESET_TTL_MS);
  assert.equal(resetLink("https://dating.qupda.com", "ab-c_d"), "https://dating.qupda.com/reset-password?token=ab-c_d");
});

test("the reset email is in the person's language, escapes their name and carries the link", () => {
  const link = "https://dating.qupda.com/reset-password?token=abc";
  const nb = resetEmail(tFor("nb"), { name: "Kari", link, locale: "nb" });
  assert.equal(nb.subject, "Tilbakestill passordet ditt på Qup Dating");
  assert.ok(nb.text.startsWith("Hei Kari,"));
  assert.ok(nb.text.includes(link));
  assert.ok(nb.html.includes(`href="${link}"`));
  assert.ok(nb.html.includes('lang="nb" dir="ltr"'));

  const evil = resetEmail(tFor("en"), { name: "<script>x</script>", link, locale: "en" });
  assert.ok(!evil.html.includes("<script>x"));
  assert.ok(evil.html.includes("&lt;script&gt;"));

  assert.ok(resetEmail(tFor("ar"), { name: "Noor", link, locale: "ar" }).html.includes('dir="rtl"'));
  for (const code of ["ja", "he", "th"]) assert.notEqual(resetEmail(tFor(code), { name: "A", link, locale: code }).subject, "email.resetSubject");
});

// ---- Email sending

test("without an API key the email is printed instead of sent", async () => {
  const lines = [];
  const ok = await sendMail({ to: "a@b.no", subject: "Hi", text: "the link", html: "<p>" }, { apiKey: "", log: { log: (s) => lines.push(s) } });
  assert.equal(ok, true);
  assert.match(lines[0], /a@b\.no[\s\S]*Hi[\s\S]*the link/);
});

test("with a key it posts to Resend, and a refusal is logged, not thrown", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => (calls.push([url, init]), { ok: true });
  assert.equal(await sendMail({ to: "a@b.no", subject: "S", text: "T", html: "H" }, { apiKey: "re_123", from: "Qup <x@qupda.com>", fetchImpl }), true);
  const [url, init] = calls[0];
  assert.equal(url, "https://api.resend.com/emails");
  assert.equal(init.headers.Authorization, "Bearer re_123");
  assert.deepEqual(JSON.parse(init.body), { from: "Qup <x@qupda.com>", to: ["a@b.no"], subject: "S", text: "T", html: "H" });

  const errors = [];
  const log = { error: (s) => errors.push(s) };
  assert.equal(await sendMail({ to: "a@b.no", subject: "S" }, { apiKey: "k", fetchImpl: async () => ({ ok: false, status: 403, text: async () => "domain not verified" }), log }), false);
  assert.equal(await sendMail({ to: "a@b.no", subject: "S" }, { apiKey: "k", fetchImpl: async () => { throw new Error("offline"); }, log }), false);
  assert.match(errors[0], /403 domain not verified/);
  assert.match(errors[1], /offline/);
});

// ---- Session versions

test("session tokens carry the session version; real-time tokens are marked", () => {
  assert.deepEqual(readToken(signToken(ME, 3)), { userId: ME, version: 3, realtime: false });
  assert.equal(readToken(signToken(ME)).version, 0);
  assert.equal(readToken(signRealtimeToken(ME)), null);
  assert.equal(readToken(signRealtimeToken(ME), { realtime: true }).realtime, true);
  assert.equal(verifyToken(signToken(ME, 2)), ME);
});

// ---- Deleting an account, with stand-in models

test("deleteUserData removes likes, blocks, every match with all its messages, and the user", async () => {
  const calls = [];
  const deleter = (name) => ({ deleteMany: async (q) => (calls.push([name, q]), { deletedCount: 1 }), deleteOne: async (q) => calls.push([`${name}.one`, q]) });
  const matches = [
    { _id: "m1", users: [ME, "p1"], endedAt: null },
    { _id: "m2", users: ["p2", ME], endedAt: new Date() }, // already ended: nobody to tell
  ];
  const models = {
    User: deleter("User"),
    Like: deleter("Like"),
    Block: deleter("Block"),
    Message: deleter("Message"),
    Call: deleter("Call"),
    Match: { find: (q) => ({ lean: async () => (calls.push(["Match.find", q]), matches) }), ...deleter("Match") },
  };
  const r = await deleteUserData(models, ME);
  const q = Object.fromEntries(calls);
  assert.deepEqual(q["Match.find"], { users: ME });
  assert.deepEqual(q.Message, { $or: [{ match: { $in: ["m1", "m2"] } }, { from: ME }] });
  assert.deepEqual(q.Match, { _id: { $in: ["m1", "m2"] } });
  assert.deepEqual(q.Like, { $or: [{ from: ME }, { to: ME }] });
  assert.deepEqual(q.Block, { $or: [{ from: ME }, { to: ME }] });
  assert.deepEqual(q.Call, { $or: [{ from: ME }, { to: ME }] });
  assert.deepEqual(q["User.one"], { _id: ME });
  assert.equal(calls.at(-1)[0], "User.one", "the user goes last, after everything that points at them");
  assert.deepEqual(r, { peers: ["p1"], matches: 2, matchIds: ["m1", "m2"] });
});

// ---- HTTP, with database calls replaced by stand-ins

let server;
let base;
let hash;
const originals = { findById: User.findById, findOne: User.findOne, updateOne: User.updateOne, findOneAndUpdate: User.findOneAndUpdate };
before(async () => {
  hash = await bcrypt.hash("secret123", 4);
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
afterEach(() => Object.assign(User, originals));

const person = (extra = {}) => ({ _id: ME, name: "Kari", email: "kari@example.com", locale: "nb", birthDate: new Date("1990-01-01"), photos: [], role: "user", bannedAt: null, sessionVersion: 0, ...extra });
const json = (method, path, body, token) =>
  fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });

test("a password reset signs out every older session", async () => {
  User.findById = async () => person({ sessionVersion: 1 });
  assert.equal((await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${signToken(ME, 0)}` } })).status, 401);
  assert.equal((await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${signToken(ME, 1)}` } })).status, 200);
  // Accounts from before this change have no sessionVersion: their tokens (v 0) keep working
  User.findById = async () => person({ sessionVersion: undefined });
  assert.equal((await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${signToken(ME, 0)}` } })).status, 200);
});

test("forgot-password answers the same for unknown and known emails, and emails a link to known ones", async () => {
  const printed = [];
  const log = console.log;
  console.log = (s) => printed.push(String(s));
  try {
    User.findOne = async () => null;
    assert.equal((await json("POST", "/auth/forgot-password", { email: "nobody@example.com" })).status, 204);

    let saved;
    User.findOne = async () => person();
    User.updateOne = async (filter, update) => (saved = update);
    assert.equal((await json("POST", "/auth/forgot-password", { email: "kari@example.com" })).status, 204);
    await new Promise((r) => setTimeout(r, 50)); // the email is sent after the response
    const email = printed.find((s) => s.includes("kari@example.com"));
    assert.ok(email, "the email was printed (no RESEND_API_KEY in tests)");
    assert.match(email, /Tilbakestill passordet/);
    const token = email.match(/token=([\w-]+)/)[1];
    assert.equal(saved.$set.resetTokenHash, hashToken(token), "only the hash is stored");
    assert.ok(saved.$set.resetTokenExpires > new Date());
  } finally {
    console.log = log;
  }
  assert.equal((await json("POST", "/auth/forgot-password", { email: "not-an-email" })).status, 400);
});

test("reset-password: a bad or used link says so; a good one sets the password and signs in", async () => {
  assert.deepEqual(await (await json("POST", "/auth/reset-password", { token: "short", password: "newsecret1" })).json(), { error: "errors.resetExpired", field: "token" });
  assert.equal((await (await json("POST", "/auth/reset-password", { token: "x".repeat(43), password: "short" })).json()).error, "errors.passwordShort");

  User.findOneAndUpdate = async () => null;
  const bad = await json("POST", "/auth/reset-password", { token: "x".repeat(43), password: "newsecret1" });
  assert.equal(bad.status, 400);
  assert.deepEqual(await bad.json(), { error: "errors.resetExpired" });

  let query;
  User.findOneAndUpdate = async (filter, update, options) => ((query = { filter, update, options }), person({ sessionVersion: 1 }));
  const ok = await json("POST", "/auth/reset-password", { token: "y".repeat(43), password: "newsecret1" });
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(readToken(body.token).version, 1, "the new session has the new version");
  assert.match(ok.headers.get("set-cookie"), /qd_session=/);
  assert.equal(query.filter.resetTokenHash, hashToken("y".repeat(43)));
  assert.ok(query.filter.resetTokenExpires.$gt instanceof Date);
  assert.equal(query.filter.bannedAt, null);
  assert.deepEqual(query.update.$inc, { sessionVersion: 1 });
  assert.deepEqual(query.update.$unset, { resetTokenHash: 1, resetTokenExpires: 1 });
  assert.ok(await bcrypt.compare("newsecret1", query.update.$set.passwordHash));
  assert.deepEqual(query.options, { returnDocument: "after" });
});

test("deleting an account needs a session and the right password", async () => {
  assert.equal((await json("DELETE", "/account", { password: "x" })).status, 401);

  User.findById = () => ({ ...person(), select: async () => ({ ...person(), passwordHash: hash }) });
  const token = signToken(ME, 0);
  const missing = await json("DELETE", "/account", {}, token);
  assert.deepEqual(await missing.json(), { error: "errors.required", field: "password" });
  const wrong = await json("DELETE", "/account", { password: "nope" }, token);
  assert.equal(wrong.status, 401);
  assert.deepEqual(await wrong.json(), { error: "errors.wrongPassword" });
});
