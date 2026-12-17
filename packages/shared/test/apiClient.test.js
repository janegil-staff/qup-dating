// packages/shared/test/apiClient.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../src/apiClient.js";

test("a request that gets no answer gives up with a clear error instead of waiting silently", async () => {
  const realFetch = globalThis.fetch;
  // Like a phone calling "localhost": nothing answers until the request is aborted
  globalThis.fetch = (_url, { signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));
  try {
    const api = createApi({ baseUrl: "http://localhost:4000", timeoutMs: 30 });
    await assert.rejects(api.login({ email: "a@b.no", password: "x" }), (err) => {
      assert.equal(err.code, "errors.offline");
      assert.equal(err.status, 0);
      assert.match(err.detail, /localhost:4000\/api\/auth\/login: no answer/);
      return true;
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("a server error still gives its own error code", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "errors.wrongLogin" }), { status: 401 });
  try {
    await assert.rejects(createApi().login({ email: "a@b.no", password: "x" }), { code: "errors.wrongLogin" });
  } finally {
    globalThis.fetch = realFetch;
  }
});
