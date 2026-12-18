// packages/shared/test/errorReports.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { scrubBreadcrumb, scrubEvent } from "../src/errorReports.js";

test("error reports keep what went wrong, and drop personal data and secrets", () => {
  const event = scrubEvent({
    exception: { values: [{ type: "TypeError", value: "x is undefined" }] },
    request: {
      url: "https://api.dating.qupda.com/api/auth/reset-password?token=abc",
      method: "POST",
      data: '{"password":"hunter22"}',
      cookies: { qd_session: "jwt" },
      query_string: "token=abc",
      headers: { Cookie: "qd_session=jwt", Authorization: "Bearer jwt", "x-real-ip": "1.2.3.4", "user-agent": "Safari" },
    },
    user: { id: "u1", email: "anna@example.com", ip_address: "1.2.3.4" },
    extra: { matchId: "m1", text: "secret love letter", nested: { password: "x", ok: 1 } },
    breadcrumbs: [{ category: "console", message: "anna@example.com" }, { category: "fetch", data: { url: "/api/x?code=123456", status: 500 } }],
  });
  assert.equal(event.exception.values[0].type, "TypeError");
  assert.equal(event.request.url, "https://api.dating.qupda.com/api/auth/reset-password");
  assert.equal(event.request.method, "POST");
  assert.equal(event.request.data, undefined);
  assert.equal(event.request.cookies, undefined);
  assert.equal(event.request.query_string, undefined);
  assert.deepEqual(event.request.headers, { "user-agent": "Safari" });
  assert.deepEqual(event.user, { id: "u1" });
  assert.deepEqual(event.extra, { matchId: "m1", text: "[hidden]", nested: { password: "[hidden]", ok: 1 } });
  assert.equal(event.breadcrumbs.length, 1, "console messages are dropped");
  assert.deepEqual(event.breadcrumbs[0].data, { url: "/api/x", status: 500 });
});

test("breadcrumbs: console messages dropped, query strings cut", () => {
  assert.equal(scrubBreadcrumb({ category: "console", message: "hi" }), null);
  assert.equal(scrubBreadcrumb({ category: "fetch", data: { url: "/api/x?code=1" } }).data.url, "/api/x");
  assert.deepEqual(scrubBreadcrumb({ category: "navigation", data: { to: "/chat/1" } }), { category: "navigation", data: { to: "/chat/1" } });
});
