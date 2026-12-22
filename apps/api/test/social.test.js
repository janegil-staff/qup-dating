// apps/api/test/social.test.js
// Google/Apple sign-in: token checks with our own test keys (no network), account linking, finishing sign-up.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { verifyIdToken } from "../src/lib/socialAuth.js";
import { findSocialUser, socialName } from "../src/controllers/authController.js";
import { readSignupToken, signSignupToken } from "../src/lib/token.js";
import { socialCompleteSchema, socialSchema } from "@qup-dating/shared/schemas";

let keys;
let privateKey;
const now = new Date("2026-12-17T12:00:00Z");

before(async () => {
  const pair = await generateKeyPair("RS256");
  privateKey = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: "test", alg: "RS256" };
  keys = createLocalJWKSet({ keys: [jwk] });
});

const idToken = (claims, { iss = "https://accounts.google.com", aud = "web-client.apps.googleusercontent.com", exp = "1h", key } = {}) =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .setIssuer(iss)
    .setAudience(aud)
    .setIssuedAt(Math.floor(now.getTime() / 1000))
    .setExpirationTime(exp === "past" ? Math.floor(now.getTime() / 1000) - 60 : Math.floor(now.getTime() / 1000) + 3600)
    .sign(key ?? privateKey);

const verify = (provider, token, audience = ["web-client.apps.googleusercontent.com"]) => verifyIdToken(provider, token, { audience, keys, currentDate: now });

test("a Google token made for our app is accepted, with the email and first name", async () => {
  const token = await idToken({ sub: "g-123", email: "Kari@Example.com", email_verified: true, given_name: "Kari", name: "Kari Nordmann" });
  assert.deepEqual(await verify("google", token), { sub: "g-123", email: "kari@example.com", emailVerified: true, name: "Kari" });
});

test("Apple's tokens work too ('true' as a string, no name)", async () => {
  const token = await idToken({ sub: "a-1", email: "x@privaterelay.appleid.com", email_verified: "true" }, { iss: "https://appleid.apple.com", aud: "com.qup.dating" });
  assert.deepEqual(await verify("apple", token, ["com.qup.dating"]), { sub: "a-1", email: "x@privaterelay.appleid.com", emailVerified: true, name: null });
});

test("tokens for another app, from another issuer, expired or forged are refused", async () => {
  await assert.rejects(verify("google", await idToken({ sub: "g" }, { aud: "someone-elses-app" })));
  await assert.rejects(verify("google", await idToken({ sub: "g" }, { iss: "https://evil.example" })));
  await assert.rejects(verify("google", await idToken({ sub: "g" }, { exp: "past" })));
  const other = await generateKeyPair("RS256");
  await assert.rejects(verify("google", await idToken({ sub: "g" }, { key: other.privateKey })), "signed with someone else's key");
  await assert.rejects(verify("apple", await idToken({ sub: "g" })), "a Google token is not an Apple token");
});

// A tiny stand-in for the User model
const fakeUsers = (list) => ({
  findOne: async (q) => list.find((u) => Object.entries(q).every(([k, v]) => u[k] === v)) ?? null,
});

test("a returning person is found by their Google/Apple ID", async () => {
  const kari = { email: "kari@example.com", googleId: "g-1" };
  assert.equal(await findSocialUser(fakeUsers([kari]), "google", { sub: "g-1", email: "other@example.com", emailVerified: true }), kari);
});

test("an existing email account is linked, but only when Google/Apple confirmed the email", async () => {
  const kari = { email: "kari@example.com" };
  assert.equal(await findSocialUser(fakeUsers([kari]), "google", { sub: "g-9", email: "kari@example.com", emailVerified: false }), null, "unconfirmed: could be anyone");
  const linked = await findSocialUser(fakeUsers([kari]), "google", { sub: "g-9", email: "kari@example.com", emailVerified: true });
  assert.equal(linked, kari);
  assert.equal(kari.googleId, "g-9");
  assert.equal(await findSocialUser(fakeUsers([kari]), "apple", { sub: "a-1", email: "new@example.com", emailVerified: true }), null, "new person");
});

test("the sign-up token carries who Google/Apple vouched for, and only that", () => {
  const token = signSignupToken({ provider: "apple", sub: "a-1", email: "x@privaterelay.appleid.com", name: "ignored" });
  assert.deepEqual(readSignupToken(token), { provider: "apple", sub: "a-1", email: "x@privaterelay.appleid.com" });
  assert.equal(readSignupToken("not-a-token"), null);
  // Apple's (encrypted) refresh token rides along until the account exists, so it can be revoked later
  const withApple = signSignupToken({ provider: "apple", sub: "a-1", email: "x@privaterelay.appleid.com", appleToken: "sealed.token.value" });
  assert.equal(readSignupToken(withApple).appleToken, "sealed.token.value");
});

test("Apple accounts are never asked for a name; Google ones need it", () => {
  assert.equal(socialName("apple", "Kari", "nb"), "Kari");
  assert.equal(socialName("apple", undefined, "nb"), "Nytt medlem");
  assert.equal(socialName("apple", undefined, "en"), "New member");
  assert.equal(socialName("google", undefined, "en"), null);
  assert.equal(socialCompleteSchema.safeParse({ signupToken: "x".repeat(40), gender: "woman", birthDate: "1990-05-01" }).success, true);
});

test("finishing sign-up needs a gender and an 18+ birth date", () => {
  const base = { signupToken: "x".repeat(40), name: "Kari", gender: "woman" };
  assert.equal(socialCompleteSchema.safeParse({ ...base, birthDate: "1990-05-01" }).success, true);
  const young = socialCompleteSchema.safeParse({ ...base, birthDate: "2015-05-01" });
  assert.equal(young.success, false);
  assert.equal(young.error.issues[0].message, "errors.mustBe18");
  const { gender, ...noGender } = base;
  assert.equal(socialCompleteSchema.safeParse({ ...noGender, birthDate: "1990-05-01" }).error.issues[0].message, "errors.chooseGender");
  assert.equal(socialSchema.safeParse({ provider: "facebook", idToken: "x".repeat(40) }).success, false);
});

after(() => {});
