// apps/api/test/clientIp.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, realClientIp } from "../src/lib/clientIp.js";

const secret = "s3cret-shared-with-the-website";

test("the website's forwarded IP counts only with the right secret", () => {
  assert.equal(clientIp({ "x-qd-client-ip": "203.0.113.7", "x-qd-proxy-key": secret }, { proxySecret: secret }), "203.0.113.7");
  assert.equal(clientIp({ "x-qd-client-ip": "203.0.113.7", "x-qd-proxy-key": "guess" }, { proxySecret: secret }), null);
  assert.equal(clientIp({ "x-qd-client-ip": "203.0.113.7" }, { proxySecret: secret }), null);
  assert.equal(clientIp({ "x-qd-client-ip": "203.0.113.7", "x-qd-proxy-key": "" }, { proxySecret: "" }), null, "no secret configured, never trusted");
});

test("the host's header is used for direct requests (the app)", () => {
  const opts = { proxySecret: secret, ipHeader: "do-connecting-ip" };
  assert.equal(clientIp({ "do-connecting-ip": "198.51.100.2" }, opts), "198.51.100.2");
  assert.equal(clientIp({ "do-connecting-ip": "198.51.100.2, 10.0.0.1" }, opts), "198.51.100.2");
  assert.equal(clientIp({}, opts), null);
  assert.equal(clientIp({ "do-connecting-ip": "198.51.100.2" }, { proxySecret: secret }), null, "only when configured");
});

test("the middleware sets req.ip and drops the secret header", () => {
  const req = { headers: { "x-qd-client-ip": "203.0.113.7", "x-qd-proxy-key": secret } };
  let called = false;
  realClientIp({ proxySecret: secret })(req, {}, () => (called = true));
  assert.equal(called, true);
  assert.equal(req.ip, "203.0.113.7");
  assert.equal("x-qd-proxy-key" in req.headers, false);
});

test("rate limits count each visitor separately behind the website's proxy", async () => {
  process.env.PROXY_SECRET ??= "";
  const { createApp } = await import("../src/app.js");
  const { env } = await import("../src/config/env.js");
  env.proxySecret = secret; // as if PROXY_SECRET were set
  const server = createApp().listen(0);
  const url = `http://localhost:${server.address().port}/api/auth/login`;
  const tryLogin = (ip) =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-qd-client-ip": ip, "x-qd-proxy-key": secret }, body: "{}" }).then((r) => r.status);
  try {
    let last;
    for (let i = 0; i < 21; i++) last = await tryLogin("203.0.113.7"); // the sign-in limit is 20 per 15 minutes
    assert.equal(last, 429, "one visitor hits the limit");
    assert.notEqual(await tryLogin("203.0.113.8"), 429, "another visitor through the same proxy doesn't");
  } finally {
    env.proxySecret = "";
    server.close();
  }
});
