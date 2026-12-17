// apps/web/src/lib/api.js
import { createApi } from "@qup-dating/shared/api";

// Same origin: next.config.mjs rewrites /api to the Express API, and the session is an httpOnly cookie
export const api = createApi({ baseUrl: "" });
