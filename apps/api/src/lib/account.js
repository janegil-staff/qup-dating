// apps/api/src/lib/account.js
// Deleting an account removes everything that belongs to it. Models are passed in, so it can be tested
// without MongoDB. Reports stay, so moderators can still handle them; they then show "Deleted account".

/**
 * Deletes the user's likes, blocks and calls (both directions), every match they were in with all its messages
 * (also the other person's, since that conversation can no longer be shown), and the user.
 * Returns the ids of people they had an active match with, so they can be told.
 */
export async function deleteUserData({ User, Like, Match, Message, Block, Call }, userId) {
  const matches = await Match.find({ users: userId }, { users: 1, endedAt: 1 }).lean();
  const matchIds = matches.map((m) => m._id);
  const peers = matches.filter((m) => !m.endedAt).flatMap((m) => m.users.map(String).filter((u) => u !== String(userId)));

  await Promise.all([
    Message.deleteMany({ $or: [{ match: { $in: matchIds } }, { from: userId }] }),
    Match.deleteMany({ _id: { $in: matchIds } }),
    Like.deleteMany({ $or: [{ from: userId }, { to: userId }] }),
    Block.deleteMany({ $or: [{ from: userId }, { to: userId }] }),
    Call?.deleteMany({ $or: [{ from: userId }, { to: userId }] }),
  ]);
  await User.deleteOne({ _id: userId });
  return { peers, matches: matchIds.length, matchIds };
}
