// apps/api/test/emailCode.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyEmailSchema } from "@qup-dating/shared/schemas";
import { checkCode, CODE_TTL_MS, codeEmail, hashCode, MAX_CODE_ATTEMPTS, newEmailCode } from "../src/lib/emailCode.js";
import { privateProfile } from "../src/lib/serialize.js";

const NOW = Date.parse("2026-12-17T22:00:00Z");

test("a new code has 6 digits, is stored only as a hash tied to the account, and lasts 30 minutes", () => {
  const { code, hash, expires } = newEmailCode("u1", NOW, () => 4217);
  assert.equal(code, "004217");
  assert.equal(hash, hashCode("u1", "004217"));
  assert.notEqual(hash, hashCode("u2", "004217")); // the same code for another account doesn't match
  assert.ok(!hash.includes(code));
  assert.equal(expires.getTime(), NOW + CODE_TTL_MS);
  assert.match(newEmailCode("u1").code, /^\d{6}$/);
});

test("checking a code: right, wrong, too old, or used up by wrong tries", () => {
  const { code, hash, expires } = newEmailCode("u1", NOW, () => 123456);
  assert.equal(checkCode({ hash, expires, attempts: 0 }, "u1", code, NOW + 60e3), "ok");
  assert.equal(checkCode({ hash, expires, attempts: 0 }, "u1", "654321", NOW), "wrong");
  assert.equal(checkCode({ hash, expires, attempts: 0 }, "u2", code, NOW), "wrong");
  assert.equal(checkCode({ hash, expires, attempts: 0 }, "u1", code, NOW + CODE_TTL_MS + 1), "expired");
  assert.equal(checkCode({ hash, expires, attempts: MAX_CODE_ATTEMPTS }, "u1", code, NOW), "expired");
  assert.equal(checkCode({}, "u1", code, NOW), "expired");
});

test("the code must be six digits; spaces around it are fine", () => {
  assert.equal(verifyEmailSchema.parse({ code: " 123456 " }).code, "123456");
  assert.ok(!verifyEmailSchema.safeParse({ code: "12345" }).success);
  assert.ok(!verifyEmailSchema.safeParse({ code: "12a456" }).success);
});

test("the code email is in the person's language, with the code in the subject and the text", () => {
  const t = (key, vars = {}) => ({ "email.resetHello": `Hei ${vars.name},`, "email.codeSubject": `${vars.code} er koden din`, "email.codeText": "Skriv inn koden.", "email.codeIgnore": "Ignorer." })[key];
  const mail = codeEmail(t, { name: "Jan <b>", code: "004217", locale: "nb" });
  assert.equal(mail.subject, "004217 er koden din");
  assert.match(mail.text, /004217/);
  assert.match(mail.html, /004217/);
  assert.match(mail.html, /Jan &lt;b&gt;/); // names are escaped
});

test("the apps learn whether the email is confirmed; older accounts count as confirmed", () => {
  const base = { _id: "a".repeat(24), name: "Jan", email: "jan@example.com", birthDate: new Date("1983-03-14"), photos: [] };
  assert.equal(privateProfile({ ...base, emailVerified: false }).emailVerified, false);
  assert.equal(privateProfile({ ...base, emailVerified: true }).emailVerified, true);
  assert.equal(privateProfile(base).emailVerified, true);
});
