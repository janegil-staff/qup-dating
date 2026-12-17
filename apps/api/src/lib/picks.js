// apps/api/src/lib/picks.js
// Daily picks: a few people a day who fit you best, with a short reason for each. Kept free of the database
// so it is easy to test. The same day gives the same picks; a new day (UTC) mixes them up again.
import { createHash } from "node:crypto";
import { DAY_MS } from "./likes.js";

export const PICKS_PER_DAY = 4;
export const NEARBY_KM = 10;

/** "2026-12-17": the day picks belong to, and when the next ones come. */
export const pickDay = (now = new Date()) => new Date(now).toISOString().slice(0, 10);
export const nextPicksAt = (now = new Date()) => new Date(Date.parse(pickDay(now)) + DAY_MS);

/** 0 ≤ n < 1, fixed for one viewer, one person and one day: mixes equal scores differently every day. */
export function dailyJitter(viewerId, personId, day) {
  const hex = createHash("sha256").update(`${viewerId}:${personId}:${day}`).digest("hex").slice(0, 8);
  return parseInt(hex, 16) / 0x100000000;
}

/**
 * How well someone fits me, and why. reasons are what the card shows, best first:
 *   { key: "picks.inCommon", interest, more } · { key: "picks.sameGoal", goal } · { key: "verify.badge" } · { key: "picks.nearby" }
 */
export function scorePick(me, person, now = Date.now()) {
  let score = 0;
  const reasons = [];

  const mine = new Set(me.interests ?? []);
  const shared = (person.interests ?? []).filter((i) => mine.has(i));
  if (shared.length) {
    score += 2 * Math.min(shared.length, 4);
    reasons.push({ key: "picks.inCommon", interest: shared[0], more: shared.length - 1 });
  }
  if (me.goal && person.goal === me.goal) {
    score += 3;
    reasons.push({ key: "picks.sameGoal", goal: person.goal });
  }
  if (person.verified) {
    score += 2;
    reasons.push({ key: "verify.badge" });
  }
  if (person.distanceKm != null && person.distanceKm <= NEARBY_KM) {
    score += 1;
    reasons.push({ key: "picks.nearby" });
  }

  // Not shown as reasons, but they make a good pick: active lately and a full profile
  const activeAt = person.lastActiveAt ? new Date(person.lastActiveAt).getTime() : 0;
  if (now - activeAt < 2 * DAY_MS) score += 2;
  else if (now - activeAt < 7 * DAY_MS) score += 1;
  if ((person.prompts ?? []).length >= 2) score += 1;
  if ((person.photos ?? []).length >= 3) score += 1;
  const mySpoken = new Set(me.languages ?? []);
  if ((person.languages ?? []).some((l) => mySpoken.has(l))) score += 1;

  return { score, reasons: reasons.slice(0, 2) };
}

/** The day's picks from public profiles (with distanceKm): best fits first, each with its reasons. */
export function choosePicks(me, people, day, count = PICKS_PER_DAY, now = Date.now()) {
  return people
    .map((person) => {
      const { score, reasons } = scorePick(me, person, now);
      return { person, reasons, rank: score + 3 * dailyJitter(String(me._id ?? me.id), person.id, day) };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, count)
    .map(({ person, reasons }) => ({ ...person, reasons }));
}
