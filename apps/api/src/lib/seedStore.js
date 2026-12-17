// apps/api/src/lib/seedStore.js
// Writes and removes seed data. Models are passed in, so this can be tested without a database.
import { pairKeyOf } from "../models/Match.js";
import { nearestCity } from "./cities.js";

/** "Oslo, NO" for a seed person's position, as if their phone had sent it. */
const placeNear = ({ lat, lng }) => {
  const c = nearestCity(lat, lng);
  return c ? { name: c.name, country: c.country } : null;
};

/**
 * Deletes every seed user and everything they took part in: likes both ways, matches (with all
 * their messages, also those written by real users), blocks and reports in either direction.
 */
export async function clearSeed({ User, Like, Match, Message, Block, Report }) {
  const ids = await User.find({ seed: true }).distinct("_id");
  if (!ids.length) return { users: 0, likes: 0, matches: 0, messages: 0, blocks: 0, reports: 0 };

  const matchIds = await Match.find({ users: { $in: ids } }).distinct("_id");
  const [messages, matches, likes, blocks, reports, users] = await Promise.all([
    Message.deleteMany({ $or: [{ match: { $in: matchIds } }, { from: { $in: ids } }] }),
    Match.deleteMany({ _id: { $in: matchIds } }),
    Like.deleteMany({ $or: [{ from: { $in: ids } }, { to: { $in: ids } }] }),
    Block.deleteMany({ $or: [{ from: { $in: ids } }, { to: { $in: ids } }] }),
    Report.deleteMany({ $or: [{ from: { $in: ids } }, { about: { $in: ids } }] }),
    User.deleteMany({ _id: { $in: ids } }),
  ]);

  return {
    users: users.deletedCount,
    likes: likes.deletedCount,
    matches: matches.deletedCount,
    messages: messages.deletedCount,
    blocks: blocks.deletedCount,
    reports: reports.deletedCount,
  };
}

/** Inserts data from buildSeedData(). Every user gets seed: true and the same password hash. */
export async function insertSeed({ User, Like, Match, Message, Block, Report }, data, passwordHash) {
  const docs = await User.insertMany(
    data.users.map(({ location, ...u }) => ({
      ...u,
      passwordHash,
      seed: true,
      photos: (u.photos ?? []).map((url) => ({ url })),
      location: { type: "Point", coordinates: [location.lng, location.lat] },
      locationSource: "device",
      place: placeNear(location),
    }))
  );
  const id = (i) => docs[i]._id;

  await Like.insertMany(data.likes.map((l) => ({ from: id(l.from), to: id(l.to), action: l.action })));

  let messageCount = 0;
  for (const m of data.matches) {
    const [a, b] = m.users.map(id);
    const last = m.messages.at(-1)?.createdAt ?? null;
    const match = await Match.create({
      users: [a, b].sort((x, y) => String(x).localeCompare(String(y))),
      pairKey: pairKeyOf(a, b),
      lastMessageAt: last,
      endedAt: m.endedAt ?? null,
    });
    // Keep the seeded times instead of "now"
    await Message.insertMany(
      m.messages.map((msg) => ({ match: match._id, from: id(msg.from), text: msg.text, createdAt: msg.createdAt, updatedAt: msg.createdAt })),
      { timestamps: false }
    );
    messageCount += m.messages.length;
  }

  const blocks = data.blocks ?? [];
  const reports = data.reports ?? [];
  if (blocks.length) await Block.insertMany(blocks.map((b) => ({ from: id(b.from), to: id(b.to) })));
  if (reports.length) {
    await Report.insertMany(
      reports.map((r) => ({ from: id(r.from), about: id(r.about), reason: r.reason, details: r.details, createdAt: r.createdAt, updatedAt: r.createdAt })),
      { timestamps: false }
    );
  }

  return { users: docs.length, likes: data.likes.length, matches: data.matches.length, messages: messageCount, reports: reports.length };
}
