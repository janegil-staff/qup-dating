// apps/api/src/controllers/likeController.js
import { Like } from "../models/Like.js";
import { Match, pairKeyOf } from "../models/Match.js";
import { Block } from "../models/Block.js";
import { User } from "../models/User.js";
import { HttpError } from "../lib/HttpError.js";
import { publicProfile } from "../lib/serialize.js";
import { emitToUser } from "../lib/realtime.js";
import { pushTo } from "../lib/chat.js";

// POST /api/likes — { to, action: "like" | "pass" }
export async function decide(req, res) {
  const me = req.user;
  const { to, action } = req.body;
  if (String(me._id) === to) throw new HttpError(400, "errors.generic");

  const other = await User.findById(to);
  const blocked = await Block.exists({ $or: [{ from: me._id, to }, { from: to, to: me._id }] });
  if (!other || other.bannedAt || blocked) throw new HttpError(404, "errors.generic");

  await Like.updateOne({ from: me._id, to }, { $set: { action } }, { upsert: true });

  if (action === "pass") return res.json({ matched: false });

  const likedBack = await Like.exists({ from: to, to: me._id, action: "like" });
  if (!likedBack) return res.json({ matched: false });

  const pairKey = pairKeyOf(me._id, to);
  const existing = await Match.findOne({ pairKey });
  const match =
    existing ??
    (await Match.create({ pairKey, users: [me._id, other._id].sort((a, b) => String(a).localeCompare(String(b))) }));

  if (!existing) {
    // The other person learns about it right away: live in the app, or as a push notification
    const matchId = String(match._id);
    emitToUser(String(other._id), "match:new", { matchId, person: publicProfile(me), me: publicProfile(other) });
    pushTo(String(other._id), (t) => ({
      title: `${t("swipe.itsAMatch")} 💕`,
      body: t("swipe.matchWith", { name: me.name }),
      data: { url: `/chat/${matchId}`, matchId },
    })).catch(() => {});
  }

  res.json({ matched: true, matchId: String(match._id), person: publicProfile(other), me: publicProfile(me) });
}
