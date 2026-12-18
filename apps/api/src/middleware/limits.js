// apps/api/src/middleware/limits.js
// Per-person limits for things one account could flood others with: messages, calls, likes, reports. Counted per
// signed-in user (not per IP, so people on the same Wi-Fi don't share a limit). Put after requireAuth.
// The counts live in the API's memory, which is why it runs as one instance (see .do/app.yaml).
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const perUserKey = (req) => (req.user?._id ? `u:${req.user._id}` : ipKeyGenerator(req.ip ?? ""));

const perUser = (windowMs, limit) => rateLimit({ windowMs, limit, keyGenerator: perUserKey, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "errors.tooMany" } });

export const limits = {
  messages: perUser(MINUTE, 30), // fast typing is fine, a script isn't
  reactions: perUser(MINUTE, 60),
  calls: perUser(10 * MINUTE, 6), // nobody gets rung over and over
  likes: perUser(HOUR, 600), // lots of swiping is normal
  reports: perUser(24 * HOUR, 20),
  blocks: perUser(24 * HOUR, 50),
  profile: perUser(HOUR, 120),
};
