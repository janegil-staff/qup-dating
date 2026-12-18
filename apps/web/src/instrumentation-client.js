// apps/web/src/instrumentation-client.js
// Error reports from visitors' browsers to Sentry, only when NEXT_PUBLIC_SENTRY_DSN is set. They carry what went
// wrong and where, never what people typed or sent (see packages/shared/src/errorReports.js).
import * as Sentry from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent } from "@qup-dating/shared/error-reports";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    sendDefaultPii: false,
    tracesSampleRate: 0, // errors only
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
    // Noise from browser extensions and old browsers, not from our code
    ignoreErrors: ["ResizeObserver loop limit exceeded", "ResizeObserver loop completed with undelivered notifications", "Non-Error promise rejection captured"],
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
