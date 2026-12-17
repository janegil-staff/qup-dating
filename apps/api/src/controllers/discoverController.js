// apps/api/src/controllers/discoverController.js
import { User } from "../models/User.js";
import { Like } from "../models/Like.js";
import { Block } from "../models/Block.js";
import { publicProfile } from "../lib/serialize.js";
import { superLikesUsed } from "./likeController.js";
import { superLikesLeft } from "../lib/likes.js";

const PAGE_SIZE = 20;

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

// GET /api/discover — people near me who fit my filters, and whom I fit, not seen before
export async function discover(req, res) {
  const me = req.user;

  const [decided, blocked, blockedBy] = await Promise.all([
    Like.find({ from: me._id }).distinct("to"),
    Block.find({ from: me._id }).distinct("to"),
    Block.find({ to: me._id }).distinct("from"),
  ]);

  const filter = {
    _id: { $nin: [me._id, ...decided, ...blocked, ...blockedBy] },
    birthDate: birthDateRange(me.ageMin, me.ageMax),
    "photos.0": { $exists: true }, // only people with at least one photo
    bannedAt: null, // also matches people without the field
  };
  if (me.interestedIn?.length) filter.gender = { $in: me.interestedIn };
  if (me.gender) filter.interestedIn = me.gender;

  let people;
  if (me.location?.coordinates?.length) {
    people = await User.aggregate([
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
      { $limit: PAGE_SIZE },
    ]);
  } else {
    // No location yet: show recently active people
    people = await User.find(filter).sort({ lastActiveAt: -1 }).limit(PAGE_SIZE).lean();
  }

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
