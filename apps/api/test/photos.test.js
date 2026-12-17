// apps/api/test/photos.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { createApp } from "../src/app.js";
import { MAX_PHOTOS, ownsPublicId, photoUrl, reorder, signUpload, userFolder } from "../src/lib/photos.js";

test("signUpload makes a public id in the user's own folder and a valid Cloudinary signature", () => {
  cloudinary.config({ cloud_name: "demo", api_key: "key123", api_secret: "secret456" });
  const s = signUpload(cloudinary, "u1", 1_700_000_000_000);

  assert.equal(s.uploadUrl, "https://api.cloudinary.com/v1_1/demo/image/upload");
  assert.equal(s.apiKey, "key123");
  assert.equal(s.timestamp, 1_700_000_000);
  assert.equal(s.asset_folder, userFolder("u1"));
  assert.match(s.public_id, /^qup-dating\/users\/u1\/[\w-]{12}$/);

  // Cloudinary's rule: sorted "key=value" pairs joined with &, then the secret, SHA-1
  const expected = createHash("sha1")
    .update(`asset_folder=${s.asset_folder}&public_id=${s.public_id}&timestamp=${s.timestamp}secret456`)
    .digest("hex");
  assert.equal(s.signature, expected);
  assert.equal(JSON.stringify(s).includes("secret456"), false, "the secret never leaves the API");
});

test("every upload gets a new public id", () => {
  const ids = new Set(Array.from({ length: 50 }, () => signUpload(cloudinary, "u1").public_id));
  assert.equal(ids.size, 50);
});

test("ownsPublicId only accepts ids inside the user's folder", () => {
  assert.ok(ownsPublicId("u1", "qup-dating/users/u1/abc"));
  assert.equal(ownsPublicId("u1", "qup-dating/users/u2/abc"), false);
  assert.equal(ownsPublicId("u1", "qup-dating/users/u1"), false);
  assert.equal(ownsPublicId("u1", "qup-dating/users/u10/abc"), false);
  assert.equal(ownsPublicId("u1", "qup-dating/users/u1/../u2/abc"), false);
  assert.equal(ownsPublicId("u1", "qup-dating/seed/women/woman-01"), false);
  assert.equal(ownsPublicId("u1", undefined), false);
});

test("photoUrl is face-cropped 3:4 and auto format/quality", () => {
  const url = photoUrl(cloudinary, "qup-dating/users/u1/abc", 42);
  assert.match(url, /^https:\/\/res\.cloudinary\.com\/demo\/image\/upload\/c_fill,g_face,h_1200,w_900\/f_auto,q_auto\/v42\/qup-dating\/users\/u1\/abc/);
});

test("reorder accepts only a full permutation", () => {
  assert.deepEqual(reorder(["a", "b", "c"], [2, 0, 1]), ["c", "a", "b"]);
  assert.equal(reorder(["a", "b", "c"], [0, 1]), null);
  assert.equal(reorder(["a", "b", "c"], [0, 0, 1]), null);
  assert.equal(reorder(["a", "b", "c"], [0, 1, 3]), null);
  assert.equal(reorder(["a", "b"], [0, 1.5]), null);
  assert.equal(MAX_PHOTOS, 6);
});

// ---- HTTP, without a database: every photo route needs a session
let server;
let base;
before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

test("photo routes need a session", async () => {
  for (const [method, path] of [["POST", "/photos/sign"], ["POST", "/photos"], ["PUT", "/photos/order"], ["DELETE", "/photos/0"]]) {
    const res = await fetch(`${base}${path}`, { method, headers: { "Content-Type": "application/json" }, body: method === "DELETE" ? undefined : "{}" });
    assert.equal(res.status, 401, `${method} ${path}`);
  }
});
