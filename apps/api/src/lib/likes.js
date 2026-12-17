// apps/api/src/lib/likes.js
// Small rules for likes, kept free of the database so they are easy to test.
import { SUPER_LIKES_PER_DAY } from "@qup-dating/shared/schemas";

export const DAY_MS = 24 * 60 * 60 * 1000;
export const LIKES = ["like", "superlike"]; // what counts as liking someone

/** Super likes left, from how many were sent in the last 24 hours. */
export const superLikesLeft = (usedToday) => Math.max(0, SUPER_LIKES_PER_DAY - usedToday);

/** Kilometres between two [lng, lat] points (haversine), rounded like Discover: at least 1. */
export function kmBetween(a, b) {
  if (!a?.length || !b?.length) return null;
  const rad = (x) => (x * Math.PI) / 180;
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.max(1, Math.round(6371 * 2 * Math.asin(Math.sqrt(h))));
}

/** Likes You: super likes first, then the newest. */
export const sortReceived = (likes) =>
  [...likes].sort((a, b) => (b.action === "superlike") - (a.action === "superlike") || new Date(b.updatedAt) - new Date(a.updatedAt));
