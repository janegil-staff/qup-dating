// packages/shared/src/errorReports.js
// What error reports (Sentry) may contain. Used by the API, the website and the app before a report leaves the
// server or the device: what went wrong and where, plus at most the account ID, never anything people wrote,
// sent or uploaded, and no session cookies, tokens, emails or IP addresses.

const SECRET_HEADERS = ["cookie", "authorization", "x-proxy-secret", "x-real-ip", "x-forwarded-for", "do-connecting-ip"];
const SECRET_KEYS = /pass|token|secret|code|email|answer|text|message|bio|selfie|birth|phone/i;

/** Hides values whose names sound personal or secret, e.g. in breadcrumbs and extra data. */
function hideSecrets(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 4) return value;
  if (Array.isArray(value)) return value.map((v) => hideSecrets(v, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[hidden]" : hideSecrets(v, depth + 1)]));
}

/** Sentry beforeSend: returns the event without personal data. */
export function scrubEvent(event) {
  if (!event) return event;
  const out = { ...event };
  if (out.request) {
    const { data, cookies, query_string, ...request } = out.request; // eslint-disable-line no-unused-vars
    request.headers = Object.fromEntries(Object.entries(request.headers ?? {}).filter(([k]) => !SECRET_HEADERS.includes(k.toLowerCase())));
    if (request.url) request.url = request.url.split("?")[0];
    out.request = request;
  }
  if (out.user) out.user = out.user.id ? { id: String(out.user.id) } : undefined; // no email, name or IP
  if (out.extra) out.extra = hideSecrets(out.extra);
  if (out.contexts) out.contexts = hideSecrets(out.contexts);
  if (Array.isArray(out.breadcrumbs)) {
    out.breadcrumbs = out.breadcrumbs.map(scrubBreadcrumb).filter(Boolean).map((b) => ({ ...b, data: hideSecrets(b.data) }));
  }
  return out;
}

/** Sentry beforeBreadcrumb: no console messages (they can contain anything) and no query strings in URLs. */
export function scrubBreadcrumb(crumb) {
  if (!crumb || crumb.category === "console") return null;
  if (crumb.data?.url) return { ...crumb, data: { ...crumb.data, url: String(crumb.data.url).split("?")[0] } };
  return crumb;
}
