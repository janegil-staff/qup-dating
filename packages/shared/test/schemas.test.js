// packages/shared/test/schemas.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageFrom, defaultInterestedIn, loginSchema, profileSchema, registerSchema } from "../src/schemas.js";

const yearsAgo = (n, extraDays = 0) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - n);
  d.setUTCDate(d.getUTCDate() + extraDays);
  return d.toISOString().slice(0, 10);
};
const firstError = (r) => r.error?.issues[0]?.message;

test("ageFrom counts whole years", () => {
  assert.equal(ageFrom("2000-06-15", new Date("2026-06-14T12:00:00Z")), 25);
  assert.equal(ageFrom("2000-06-15", new Date("2026-06-15T12:00:00Z")), 26);
});

test("register: 18 today is allowed, 18 tomorrow is not", () => {
  const base = { name: "Kari", email: "Kari@Example.com ", password: "secret123", gender: "woman" };
  const ok = registerSchema.safeParse({ ...base, birthDate: yearsAgo(18) });
  assert.ok(ok.success);
  assert.equal(ok.data.email, "kari@example.com");
  assert.equal(ok.data.locale, "en");
  const young = registerSchema.safeParse({ ...base, birthDate: yearsAgo(18, 1) });
  assert.equal(firstError(young), "errors.mustBe18");
});

test("errors are translation keys", () => {
  assert.equal(firstError(loginSchema.safeParse({ email: "nope", password: "x" })), "errors.invalidEmail");
  const short = registerSchema.safeParse({ name: "A", email: "a@b.no", password: "123", birthDate: yearsAgo(30), gender: "man" });
  assert.equal(firstError(short), "errors.passwordShort");
  assert.equal(firstError(registerSchema.safeParse({ name: " ", email: "a@b.no", password: "secret123", birthDate: yearsAgo(30), gender: "man" })), "errors.required");
});

test("profile: partial updates, age range must make sense", () => {
  assert.ok(profileSchema.safeParse({ bio: "Hei!" }).success);
  assert.ok(profileSchema.safeParse({ locale: "ar" }).success);
  assert.equal(profileSchema.safeParse({ locale: "xx" }).success, false);
  assert.equal(profileSchema.safeParse({ ageMin: 40, ageMax: 30 }).success, false);
});

test("sign-up asks for gender, and Show me starts from it", () => {
  const base = { name: "Kari", email: "kari@example.com", password: "secret123", birthDate: yearsAgo(30) };
  assert.equal(firstError(registerSchema.safeParse(base)), "errors.chooseGender");
  assert.equal(firstError(registerSchema.safeParse({ ...base, gender: "other" })), "errors.chooseGender");
  assert.ok(registerSchema.safeParse({ ...base, gender: "nonbinary" }).success);
  assert.deepEqual(defaultInterestedIn("man"), ["woman"]);
  assert.deepEqual(defaultInterestedIn("woman"), ["man"]);
  assert.deepEqual(defaultInterestedIn("nonbinary"), ["woman", "man", "nonbinary"]);
});
