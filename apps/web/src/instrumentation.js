// apps/web/src/instrumentation.js
// Error reports from the website's server side (page rendering), only when SENTRY_DSN is set.
import * as Sentry from "@sentry/nextjs";
import { scrubEvent } from "@qup-dating/shared/error-reports";

export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    Sentry.init({ dsn, environment: process.env.NODE_ENV, sendDefaultPii: false, tracesSampleRate: 0, beforeSend: scrubEvent });
  }
}

export const onRequestError = Sentry.captureRequestError;
