// apps/api/src/controllers/adminUsersController.js
// Admin → Users: find people, ban and unban them, make them admin, delete their account.
// Admins can't do this to themselves, and another admin must be made a normal user before a ban or deletion.
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Like } from "../models/Like.js";
import { Match } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { Block } from "../models/Block.js";
import { Report } from "../models/Report.js";
import { HttpError } from "../lib/HttpError.js";
import { pageOf, userQuery, userRow, userView, USER_FILTERS, USERS_PER_PAGE } from "../lib/adminUsers.js";
import { removeAccount } from "../lib/accountRemoval.js";
import { disconnectUser } from "../lib/realtime.js";

const LIST_FIELDS = "name email photos birthDate gender role verification emailVerified seed bannedAt createdAt lastActiveAt";

function validId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, "errors.generic");
  return id;
}

/** The person to act on, never yourself, and never another admin (make them a normal user first). */
async function target(req, { allowAdmin = false, fields } = {}) {
  const id = validId(req.params.id);
  if (id === String(req.user._id)) throw new HttpError(400, "errors.generic");
  const user = await (fields ? User.findById(id).select(fields) : User.findById(id));
  if (!user) throw new HttpError(404, "errors.generic");
  if (!allowAdmin && user.role === "admin") throw new HttpError(409, "errors.generic");
  return user;
}

async function statsFor(id) {
  const [matches, activeMatches, likesSent, likesReceived, messagesSent, reportsAbout, openReportsAbout, reportsMade, blockedBy] = await Promise.all([
    Match.countDocuments({ users: id }),
    Match.countDocuments({ users: id, endedAt: null }),
    Like.countDocuments({ from: id }),
    Like.countDocuments({ to: id }),
    Message.countDocuments({ from: id }),
    Report.countDocuments({ about: id }),
    Report.countDocuments({ about: id, status: "open" }),
    Report.countDocuments({ from: id }),
    Block.countDocuments({ to: id }),
  ]);
  return { matches, activeMatches, likesSent, likesReceived, messagesSent, reportsAbout, openReportsAbout, reportsMade, blockedBy };
}

async function detail(id) {
  const user = await User.findById(id).lean();
  if (!user) throw new HttpError(404, "errors.generic");
  return { user: userView(user, await statsFor(user._id)) };
}

// GET /api/admin/users?q=&filter=&page= — newest first, 50 a page
export async function listUsers(req, res) {
  const filter = USER_FILTERS.includes(req.query.filter) ? req.query.filter : "all";
  const query = userQuery({ q: req.query.q, filter });
  const total = await User.countDocuments(query);
  const { page, pages } = pageOf(req.query.page, total);
  const users = await User.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * USERS_PER_PAGE)
    .limit(USERS_PER_PAGE)
    .select(LIST_FIELDS)
    .lean();
  res.json({ total, page, pages, users: users.map(userRow) });
}

// GET /api/admin/users/:id
export async function getUser(req, res) {
  res.json(await detail(validId(req.params.id)));
}

// POST /api/admin/users/:id/ban — { reason? }: no sign-in, hidden everywhere, matches ended, devices disconnected
export async function banUser(req, res) {
  const user = await target(req, { fields: "_id role bannedAt" });
  if (!user.bannedAt) {
    const now = new Date();
    await User.updateOne({ _id: user._id }, { $set: { bannedAt: now, banReason: req.body.reason, pushTokens: [] } });
    await Match.updateMany({ users: user._id, endedAt: null }, { $set: { endedAt: now } });
    disconnectUser(user._id);
    console.log(`Admin ${req.user.email} banned ${user._id}`);
  }
  res.json(await detail(user._id));
}

// POST /api/admin/users/:id/role — { role: "admin" | "user" }
export async function setRole(req, res) {
  const user = await target(req, { allowAdmin: true, fields: "_id role bannedAt" });
  const { role } = req.body;
  if (role === "admin" && user.bannedAt) throw new HttpError(409, "errors.generic"); // unban first
  await User.updateOne({ _id: user._id }, { $set: { role } });
  console.log(`Admin ${req.user.email} made ${user._id} ${role === "admin" ? "an admin" : "a normal user"}`);
  res.json(await detail(user._id));
}

// DELETE /api/admin/users/:id — the account and everything that belongs to it, like deleting it yourself
export async function deleteUser(req, res) {
  const user = await target(req, { fields: "+appleRefreshToken" });
  await removeAccount(user);
  console.log(`Admin ${req.user.email} deleted the account ${user._id}`);
  res.status(204).end();
}
