// apps/web/src/proxy.js
// Runs before /api requests are passed on to the Express API (the rewrite in next.config.mjs). The API
// would otherwise see this server's address for every visitor, so its rate limits (sign-in tries, uploads)
// would count all website visitors together. This sends the visitor's IP along, with a shared secret
// (PROXY_SECRET, the same value on the API) so the API knows the header really comes from here.
import { NextResponse } from "next/server";

export function proxy(request) {
  const secret = process.env.PROXY_SECRET;
  if (!secret) return NextResponse.next();

  // Vercel sets x-forwarded-for itself, with the visitor's address first
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip");
  const headers = new Headers(request.headers);
  headers.delete("x-qd-client-ip"); // never pass on one the visitor sent
  if (ip) headers.set("x-qd-client-ip", ip);
  headers.set("x-qd-proxy-key", secret);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/api/:path*" };
