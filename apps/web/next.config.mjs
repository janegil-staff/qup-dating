// apps/web/next.config.mjs
const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  transpilePackages: ["@qup-dating/shared"],
  // Same-origin /api → Express API, so the session cookie is first-party
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
