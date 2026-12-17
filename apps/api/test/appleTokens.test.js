// apps/api/test/appleTokens.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { decodeProtectedHeader, importSPKI, jwtVerify } from "jose";
import { socialSchema } from "@qup-dating/shared/schemas";
import { appleClientSecret, appleKeyConfigured, exchangeAppleCode, openToken, revokeAppleToken, sealToken } from "../src/lib/appleTokens.js";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const cfg = {
  teamId: "Z4P9762QN5",
  keyId: "ABC123DEFG",
  privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).replace(/\n/g, "\\n"), // as one line in .env
  clientId: "com.qup.dating",
};
const quiet = { error() {} };

/** A fake Apple: remembers what was sent, answers with `reply`. */
function fakeApple(reply) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, fields: Object.fromEntries(new URLSearchParams(init.body)) });
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
  };
  return { calls, fetchImpl };
}

test("the client secret is an ES256 JWT from our team about our app, signed with the .p8 key", async () => {
  const jwt = await appleClientSecret(cfg, Date.parse("2026-12-17T22:00:00Z"));
  assert.deepEqual(decodeProtectedHeader(jwt), { alg: "ES256", kid: "ABC123DEFG" });
  const key = await importSPKI(publicKey.export({ type: "spki", format: "pem" }), "ES256");
  const { payload } = await jwtVerify(jwt, key, { currentDate: new Date("2026-12-17T22:01:00Z") });
  assert.equal(payload.iss, "Z4P9762QN5");
  assert.equal(payload.sub, "com.qup.dating");
  assert.equal(payload.aud, "https://appleid.apple.com");
  assert.ok(payload.exp - payload.iat <= 15777000); // Apple's limit is 6 months; ours is minutes
});

test("sign-in swaps Apple's one-time code for a refresh token", async () => {
  const apple = fakeApple({ body: { refresh_token: "r.abc", access_token: "a.xyz" } });
  assert.equal(await exchangeAppleCode("c.123", cfg, { fetchImpl: apple.fetchImpl, log: quiet }), "r.abc");
  assert.equal(apple.calls[0].url, "https://appleid.apple.com/auth/token");
  assert.equal(apple.calls[0].fields.grant_type, "authorization_code");
  assert.equal(apple.calls[0].fields.code, "c.123");
  assert.equal(apple.calls[0].fields.client_id, "com.qup.dating");
  assert.ok(apple.calls[0].fields.client_secret.split(".").length === 3);

  const refused = fakeApple({ status: 400, body: { error: "invalid_grant" } });
  assert.equal(await exchangeAppleCode("used", cfg, { fetchImpl: refused.fetchImpl, log: quiet }), null);
});

test("deleting the account revokes the token at Apple", async () => {
  const apple = fakeApple({ status: 200 });
  assert.equal(await revokeAppleToken("r.abc", cfg, { fetchImpl: apple.fetchImpl, log: quiet }), true);
  assert.equal(apple.calls[0].url, "https://appleid.apple.com/auth/revoke");
  assert.equal(apple.calls[0].fields.token, "r.abc");
  assert.equal(apple.calls[0].fields.token_type_hint, "refresh_token");

  const down = { fetchImpl: async () => { throw new Error("offline"); }, log: quiet };
  assert.equal(await revokeAppleToken("r.abc", cfg, down), false); // never stops the deletion
});

test("without the Apple key nothing is sent and sign-in works as before", async () => {
  const apple = fakeApple({});
  assert.equal(appleKeyConfigured({ teamId: "Z4P9762QN5", keyId: "", privateKey: "" }), false);
  assert.equal(await exchangeAppleCode("c.123", { ...cfg, keyId: "" }, { fetchImpl: apple.fetchImpl }), null);
  assert.equal(await revokeAppleToken("r.abc", { ...cfg, privateKey: "" }, { fetchImpl: apple.fetchImpl }), false);
  assert.equal(apple.calls.length, 0);
  assert.ok(socialSchema.safeParse({ provider: "apple", idToken: "x".repeat(30) }).success);
  assert.ok(socialSchema.safeParse({ provider: "apple", idToken: "x".repeat(30), authorizationCode: "c.123" }).success);
});

test("the stored refresh token is encrypted and only opens with the server secret", () => {
  const sealed = sealToken("r.abc", "secret-1");
  assert.ok(!sealed.includes("r.abc"));
  assert.notEqual(sealToken("r.abc", "secret-1"), sealed); // a new IV each time
  assert.equal(openToken(sealed, "secret-1"), "r.abc");
  assert.equal(openToken(sealed, "secret-2"), null);
  assert.equal(openToken("garbage", "secret-1"), null);
});
