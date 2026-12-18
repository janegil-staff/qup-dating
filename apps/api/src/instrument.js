// apps/api/src/instrument.js
// Error reports to Sentry, loaded before everything else (node --import ./src/instrument.js). Only when SENTRY_DSN
// is set; reports carry what went wrong and at most the account ID (see packages/shared/src/errorReports.js).
import * as Sentry from "@sentry/node";
import { scrubBreadcrumb, scrubEvent } from "@qup-dating/shared/error-reports";

const dsn = process.env.SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV ?? "development",
    release: process.env.SENTRY_RELEASE || undefined,
    sendDefaultPii: false,
    tracesSampleRate: 0, // errors only
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
}
