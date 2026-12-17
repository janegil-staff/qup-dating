// packages/shared/test/upload.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { uploadPhoto } from "../src/apiClient.js";

const signed = {
  uploadUrl: "https://api.cloudinary.com/v1_1/demo/image/upload",
  apiKey: "123",
  signature: "sig",
  public_id: "qup-dating/users/u1/abc",
  asset_folder: "qup-dating/users/u1",
  timestamp: 1700000000,
};

test("uploadPhoto signs, uploads straight to Cloudinary with every signed field, then adds the photo", async (t) => {
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, init) => (sent.push([url, init]), { ok: true, json: async () => ({}) }));
  const api = { photoSign: async () => signed, addPhoto: async (id) => ({ user: { added: id } }) };

  const res = await uploadPhoto(api, new Blob(["img"], { type: "image/jpeg" }));
  assert.deepEqual(res, { user: { added: signed.public_id } });

  const [url, init] = sent[0];
  assert.equal(url, signed.uploadUrl);
  const form = init.body;
  for (const [k, v] of [["api_key", "123"], ["signature", "sig"], ["public_id", signed.public_id], ["asset_folder", signed.asset_folder], ["timestamp", "1700000000"]]) {
    assert.equal(form.get(k), v, k);
  }
  assert.ok(form.get("file"));
});

test("a failed upload becomes errors.photoUpload and nothing is added", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 400 }));
  let added = false;
  const api = { photoSign: async () => signed, addPhoto: async () => (added = true) };
  await assert.rejects(uploadPhoto(api, new Blob(["x"])), (e) => e.code === "errors.photoUpload");
  assert.equal(added, false);
});
