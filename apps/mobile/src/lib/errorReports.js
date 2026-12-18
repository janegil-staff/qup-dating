// apps/mobile/src/lib/errorReports.js
// Error and crash reports to Sentry, only when EXPO_PUBLIC_SENTRY_DSN is set (it's in eas.json for store builds).
// Reports carry what went wrong, the app version and the device type, never what people typed, sent or uploaded
// (see packages/shared/src/errorReports.js).
import * as Sentry from "@sentry/react-native";
import { scrubBreadcrumb, scrubEvent } from "@qup-dating/shared/error-reports";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: __DEV__ ? "development" : "production",
    sendDefaultPii: false,
    tracesSampleRate: 0, // errors only
    attachScreenshot: false, // a screenshot could show someone's chat or photos
    attachViewHierarchy: false,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
}

/** Wraps the root component so crashes in it are reported too (does nothing without a DSN). */
export const withErrorReports = (Component) => (dsn ? Sentry.wrap(Component) : Component);

/** Who is signed in, by account ID only, so reports can be grouped per person. */
export const setReportUser = (id) => dsn && Sentry.setUser(id ? { id: String(id) } : null);
