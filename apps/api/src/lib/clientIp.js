// apps/api/src/lib/clientIp.js
// The visitor's real IP address, for rate limits. Two kinds of requests reach the API:
//  - From the website, through Vercel's /api rewrite. The API then sees one of Vercel's addresses, so the
//    website's proxy (apps/web/src/proxy.js) sends the visitor's IP in x-qd-client-ip, with a shared secret
//    in x-qd-proxy-key. Only with the right secret is that header believed; anyone could send it otherwise.
//  - From the app, directly. Behind DigitalOcean App Platform the visitor's IP is in its do-connecting-ip
//    header (CLIENT_IP_HEADER=do-connecting-ip). The platform sets it, so it can't be faked from outside.
import { timingSafeEqual } from "node:crypto";

export const PROXY_IP_HEADER = "x-qd-client-ip";
export const PROXY_KEY_HEADER = "x-qd-proxy-key";

const sameSecret = (a, b) => {
  if (typeof a !== "string" || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const firstIp = (value) => (typeof value === "string" ? value.split(",")[0].trim() : "") || null;

/** The client IP for a request, or null to keep Express's own req.ip. */
export function clientIp(headers, { proxySecret = "", ipHeader = "" } = {}) {
  if (proxySecret && sameSecret(headers[PROXY_KEY_HEADER], proxySecret)) {
    const ip = firstIp(headers[PROXY_IP_HEADER]);
    if (ip) return ip;
  }
  if (ipHeader) return firstIp(headers[ipHeader.toLowerCase()]);
  return null;
}

/** Express middleware: replaces req.ip with the real client IP, so every rate limit counts per visitor. */
export const realClientIp = (options) => (req, res, next) => {
  const ip = clientIp(req.headers, options);
  if (ip) Object.defineProperty(req, "ip", { value: ip, configurable: true });
  // The secret never goes further than this
  delete req.headers[PROXY_KEY_HEADER];
  next();
};
