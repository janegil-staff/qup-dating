// apps/api/src/lib/adminUsers.js
// Admin → Users: the search and filters, and what the list and the detail show. No database here, so it's easy to test.
import { personCard, personDetail } from "./moderation.js";

export const USER_FILTERS = ["all", "admins", "banned", "verified", "unconfirmed", "test"];
export const USERS_PER_PAGE = 50;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The MongoDB query for a search ("ann", "ann@x.com") and a filter. */
export function userQuery({ q = "", filter = "all" } = {}) {
  const query = {};
  const text = String(q).trim().slice(0, 100);
  if (text) {
    const like = new RegExp(escapeRegex(text), "i");
    query.$or = [{ name: like }, { email: like }];
  }
  if (filter === "admins") query.role = "admin";
  if (filter === "banned") query.bannedAt = { $ne: null };
  if (filter === "verified") query["verification.status"] = "approved";
  if (filter === "unconfirmed") query.emailVerified = false;
  if (filter === "test") query.seed = true;
  else if (filter !== "all") query.seed = { $ne: true }; // test profiles only under "Test profiles" (and "All")
  return query;
}

/** Page 1… from a query string, never below 1 or past the end. */
export function pageOf(value, total, perPage = USERS_PER_PAGE) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const n = Number.parseInt(value, 10);
  return { page: Math.min(pages, Number.isFinite(n) && n > 0 ? n : 1), pages };
}

/** One row in the list. */
export function userRow(user) {
  const detail = personDetail(user);
  return {
    ...personCard(user),
    age: detail.age,
    gender: detail.gender,
    admin: user.role === "admin",
    verified: user.verification?.status === "approved",
    emailConfirmed: user.emailVerified !== false,
    test: Boolean(user.seed),
    joinedAt: user.createdAt ?? null,
    lastActiveAt: user.lastActiveAt ?? null,
  };
}

/** The detail page: the person, how they signed up, and their activity. */
export function userView(user, stats = {}) {
  return {
    ...personDetail(user),
    ...userRow(user),
    place: user.place?.name ? [user.place.name, user.place.country].filter(Boolean).join(", ") : null,
    signIn: [user.passwordSet !== false && "email", user.googleId && "google", user.appleId && "apple"].filter(Boolean),
    paused: Boolean(user.paused),
    onboarded: user.onboarded !== false,
    stats,
  };
}
