// apps/api/test/errorReports.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Sentry from "@sentry/node";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { HttpError } from "../src/lib/HttpError.js";
import { scrubEvent } from "@qup-dating/shared/error-reports";

const events = [];
Sentry.init({
  dsn: "https://public@o1.ingest.de.sentry.io/1",
  beforeSend: (e) => (events.push(scrubEvent(e)), null),
  defaultIntegrations: false,
  sendClientReports: false,
  transport: (options) => Sentry.createTransport(options, async () => ({ statusCode: 200 })), // never sends anything
});

const res = () => {
  const r = { statusCode: 0, body: null };
  r.status = (s) => ((r.statusCode = s), r);
  r.json = (b) => ((r.body = b), r);
  return r;
};
const quiet = (fn) => {
  const log = console.error;
  console.error = () => {};
  try {
    return fn();
  } finally {
    console.error = log;
  }
};

test("unexpected errors are reported with only the account ID; expected ones aren't", async () => {
  const r1 = res();
  quiet(() => errorHandler(new Error("boom"), { user: { _id: "u1", email: "anna@example.com" }, method: "POST", route: { path: "/:id/messages" } }, r1));
  assert.equal(r1.statusCode, 500);
  assert.deepEqual(r1.body, { error: "errors.generic" });

  errorHandler(new HttpError(401, "errors.wrongPassword"), { method: "POST" }, res());
  await Sentry.flush(2000);

  assert.equal(events.length, 1, "only the unexpected one");
  assert.equal(events[0].exception.values[0].value, "boom");
  assert.deepEqual(events[0].user, { id: "u1" });
  assert.equal(events[0].tags.route, "/:id/messages");
});
