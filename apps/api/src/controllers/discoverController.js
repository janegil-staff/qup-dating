// apps/api/src/controllers/discoverController.js
import { User } from "../models/User.js";
import { Like } from "../models/Like.js";
import { Block } from "../models/Block.js";
import { publicProfile } from "../lib/serialize.js";
import { superLikesUsed } from "./likeController.js";
import { superLikesLeft } from "../lib/likes.js";
import { choosePicks, nextPicksAt, pickDay } from "../lib/picks.js";
import { HAS_VISIBLE_PHOTO } from "../lib/photoCheck.js";

const PAGE_SIZE = 20;
const PICKS_POOL = 150; // the nearest people the day's picks are chosen from

/** Birth dates for people aged between ageMin and ageMax today. */
function birthDateRange(ageMin, ageMax, today = new Date()) {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const d = today.getUTCDate();
  return {
    $lte: new Date(Date.UTC(y - ageMin, m, d)), // at least ageMin
    $gt: new Date(Date.UTC(y - ageMax - 1, m, d)), // at most ageMax
  };
}

/** Who I may see: fits my filters and I fit theirs, has a photo, not banned, not me, not blocked either way. */
export async function baseFilter(me, exclude) {
  const [blocked, blockedBy] = await Promise.all([
    Block.find({ from: me._id }).distinct("to"),
    Block.find({ to: me._id }).distinct("from"),
  ]);
  const filter = {
    _id: { $nin: [me._id, ...exclude, ...blocked, ...blockedBy] },
    birthDate: birthDateRange(me.ageMin, me.ageMax),
    ...HAS_VISIBLE_PHOTO, // only people with at least one photo others may see
    bannedAt: null, // also matches people without the field
    paused: { $ne: true }, // paused profiles are hidden
  };
  if (me.interestedIn?.length) filter.gender = { $in: me.interestedIn };
  if (me.gender) filter.interestedIn = me.gender;
  return filter;
}

/**
 * Nearest first within my distance (any distance when worldwide); recently active first without a location.
 * $geoNear only finds people who have a location, so worldwide the rest come after them, recently active first.
 */
export async function findPeople(me, filter, limit) {
  if (me.location?.coordinates?.length) {
    const near = await User.aggregate([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [...me.location.coordinates] },
          key: "location",
          distanceField: "distance",
          ...(me.worldwide ? {} : { maxDistance: me.maxDistanceKm * 1000 }), // worldwide: no limit, nearest first
          spherical: true,
          query: filter,
        },
      },
      { $sort: { distance: 1, lastActiveAt: -1 } },
      { $limit: limit },
    ]);
    if (!me.worldwide || near.length >= limit) return near;
    const elsewhere = await User.find({ ...filter, "location.coordinates": { $exists: false } })
      .sort({ lastActiveAt: -1 })
      .limit(limit - near.length)
      .lean();
    return [...near, ...elsewhere];
  }
  return User.find(filter).sort({ lastActiveAt: -1 }).limit(limit).lean();
}

// GET /api/discover — people near me who fit my filters, and whom I fit, not seen before
export async function discover(req, res) {
  const me = req.user;
  const decided = await Like.find({ from: me._id }).distinct("to");
  const people = await findPeople(me, await baseFilter(me, decided), PAGE_SIZE);

  // Who among them super liked me (shown as a badge), and how many super likes I have left today
  const [superLikedMe, used] = await Promise.all([
    Like.find({ to: me._id, action: "superlike", from: { $in: people.map((p) => p._id) } }).distinct("from"),
    superLikesUsed(me._id),
  ]);
  const starred = new Set(superLikedMe.map(String));
  res.json({
    people: people.map((p) => ({ ...publicProfile(p, p.distance), superLikedMe: starred.has(String(p._id)) })),
    superLikesLeft: superLikesLeft(used),
  });
}

// GET /api/discover/picks — today's picks: the few people who fit me best, each with why. The same all day:
// people I liked or passed today stay in the list (marked), so liking one doesn't bring in another.
export async function picks(req, res) {
  const me = req.user;
  const now = new Date();
  const day = pickDay(now);
  const decisions = await Like.find({ from: me._id }).select("to action updatedAt").lean();
  const dayStart = Date.parse(day);
  const decidedBefore = decisions.filter((d) => new Date(d.updatedAt).getTime() < dayStart).map((d) => d.to);
  const today = new Map(decisions.filter((d) => new Date(d.updatedAt).getTime() >= dayStart).map((d) => [String(d.to), d.action]));

  const pool = await findPeople(me, await baseFilter(me, decidedBefore), PICKS_POOL);
  const chosen = choosePicks(me, pool.map((p) => publicProfile(p, p.distance)), day, undefined, now.getTime());

  const superLikedMe = new Set(
    (await Like.find({ to: me._id, action: "superlike", from: { $in: chosen.map((p) => p.id) } }).distinct("from")).map(String)
  );
  res.json({
    day,
    nextAt: nextPicksAt(now).toISOString(),
    picks: chosen.map((p) => ({ ...p, superLikedMe: superLikedMe.has(p.id), decided: today.get(p.id) ?? null })),
  });
}
