// apps/api/src/controllers/adminController.js
// Moderation: the report queue, one report with its context, and the admin's decision.
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { REPORT_STATUSES, ageFrom } from "@qup-dating/shared/schemas";
import { Report } from "../models/Report.js";
import { User } from "../models/User.js";
import { Match, pairKeyOf } from "../models/Match.js";
import { Message } from "../models/Message.js";
import { HttpError } from "../lib/HttpError.js";
import { ownsPublicId } from "../lib/photos.js";
import { cloudinaryConfigured } from "../lib/seedPhotos.js";
import { HIDDEN } from "../lib/photoCheck.js";
import { disconnectUser, emitToUser } from "../lib/realtime.js";
import { pushTo } from "../lib/chat.js";
import { SELFIE_TYPE, decided, reasonKey, reviewView, selfieUrl, verificationView } from "../lib/verification.js";
import { conversationView, personCard, personDetail, reportView, resolution, resolvedScope } from "../lib/moderation.js";
import { Like } from "../models/Like.js";
import { Block } from "../models/Block.js";
import { REAL_USERS_LIMIT, clearSeedData, seedDatabase, seedPhotos } from "../lib/seedRunner.js";
import { seedJobs } from "../lib/seedJob.js";
import { TEST_EMAIL } from "../lib/seedData.js";

const LIST_LIMIT = 100;
const MESSAGE_LIMIT = 200;
const PENDING = { "verification.status": "pending", bannedAt: null };
const HELD = { "photos.status": { $in: HIDDEN }, bannedAt: null }; // people with photos held by the automatic check
const PERSON_FIELDS = "name email photos bannedAt banReason birthDate gender bio locale createdAt lastActiveAt";

/** Loads users by id into a Map (deleted accounts are simply missing). */
async function peopleById(ids) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  const users = await User.find({ _id: { $in: unique } }).select(PERSON_FIELDS).lean();
  return new Map(users.map((u) => [String(u._id), u]));
}

function validId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, "errors.generic");
  return id;
}

// GET /api/admin/summary
export async function summary(req, res) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [open, handledThisWeek, banned, verifications, photos] = await Promise.all([
    Report.countDocuments({ status: "open" }),
    Report.countDocuments({ status: { $ne: "open" }, handledAt: { $gte: weekAgo } }),
    User.countDocuments({ bannedAt: { $ne: null } }),
    User.countDocuments(PENDING),
    countHeldPhotos(),
  ]);
  res.json({ open, handledThisWeek, banned, verifications, photos });
}

// GET /api/admin/reports?status=open|dismissed|actioned
// Open reports oldest first (a queue); handled ones newest first.
export async function listReports(req, res) {
  const status = REPORT_STATUSES.includes(req.query.status) ? req.query.status : "open";
  const [reports, total] = await Promise.all([
    Report.find({ status }).sort({ createdAt: status === "open" ? 1 : -1 }).limit(LIST_LIMIT).lean(),
    Report.countDocuments({ status }),
  ]);

  const people = await peopleById(reports.flatMap((r) => [r.from, r.about, r.handledBy]));
  const openCounts = await Report.aggregate([
    { $match: { status: "open", about: { $in: [...new Set(reports.map((r) => String(r.about)))].map((id) => new mongoose.Types.ObjectId(id)) } } },
    { $group: { _id: "$about", n: { $sum: 1 } } },
  ]);
  const openAbout = new Map(openCounts.map((c) => [String(c._id), c.n]));

  res.json({
    status,
    total,
    reports: reports.map((r) => reportView(r, people, { openAboutCount: openAbout.get(String(r.about)) ?? 0 })),
  });
}

async function reportDetail(id) {
  const report = await Report.findById(validId(id)).lean();
  if (!report) throw new HttpError(404, "errors.generic");

  const [history, reportsMade, match] = await Promise.all([
    Report.find({ about: report.about, _id: { $ne: report._id } }).sort({ createdAt: -1 }).limit(50).lean(),
    Report.countDocuments({ from: report.from }),
    Match.findOne({ pairKey: pairKeyOf(report.from, report.about) }).lean(),
  ]);
  const messages = match ? await Message.find({ match: match._id }).sort({ createdAt: -1 }).limit(MESSAGE_LIMIT).lean() : [];
  const people = await peopleById([report.from, report.about, report.handledBy, ...history.flatMap((h) => [h.from, h.handledBy])]);

  return {
    report: reportView(report, people),
    person: personDetail(people.get(String(report.about))),
    reporter: { ...(personCard(people.get(String(report.from))) ?? { id: String(report.from), deleted: true }), reportsMade },
    history: history.map((h) => reportView(h, people)),
    conversation: conversationView(match, messages, report.from),
  };
}

// GET /api/admin/reports/:id
export async function getReport(req, res) {
  res.json(await reportDetail(req.params.id));
}

/** Removes every photo from the profile, and the uploaded ones from Cloudinary. */
async function removePhotos(user) {
  const uploaded = user.photos.map((p) => p.publicId).filter((id) => id && ownsPublicId(user._id, id));
  user.photos = [];
  await user.save();
  if (cloudinaryConfigured()) {
    await Promise.all(uploaded.map((id) => cloudinary.uploader.destroy(id, { invalidate: true }).catch(() => {})));
  }
}

/** Bans the account: no sign-in, hidden from Discover, every match ended, devices disconnected, no pushes. */
async function ban(user, reason) {
  const now = new Date();
  await User.updateOne({ _id: user._id }, { $set: { bannedAt: now, banReason: reason, pushTokens: [] } });
  await Match.updateMany({ users: user._id, endedAt: null }, { $set: { endedAt: now } });
  disconnectUser(user._id);
}

// POST /api/admin/reports/:id/resolve — { action: "dismiss" | "photos" | "ban", note? }
export async function resolveReport(req, res) {
  const report = await Report.findById(validId(req.params.id));
  if (!report) throw new HttpError(404, "errors.generic");
  if (report.status !== "open") throw new HttpError(409, "errors.generic"); // someone else got there first

  const { action, note } = req.body;
  const person = await User.findById(report.about);
  if (person && String(person._id) === String(req.user._id) && action !== "dismiss") throw new HttpError(400, "errors.generic");

  if (person && action === "photos") await removePhotos(person);
  if (person && action === "ban") await ban(person, report.reason);

  const { modifiedCount } = await Report.updateMany(resolvedScope(action, report), { $set: resolution(action, req.user._id, note) });
  res.json({ ...(await reportDetail(report._id)), closed: modifiedCount });
}

// POST /api/admin/users/:id/unban — lets them sign in again (ended matches stay ended)
export async function unban(req, res) {
  const user = await User.findByIdAndUpdate(validId(req.params.id), { $set: { bannedAt: null, banReason: null } }, { returnDocument: "after" }).lean();
  if (!user) throw new HttpError(404, "errors.generic");
  res.json({ person: personDetail(user) });
}

// GET /api/admin/verifications — selfies waiting for review, oldest first
export async function listVerifications(req, res) {
  const [users, total] = await Promise.all([
    User.find(PENDING).sort({ "verification.submittedAt": 1 }).limit(LIST_LIMIT).select("name birthDate photos verification createdAt").lean(),
    User.countDocuments(PENDING),
  ]);
  res.json({ total, people: users.map((u) => reviewView(u, (selfie) => selfieUrl(cloudinary, selfie))) });
}

// POST /api/admin/verifications/:id — { action: "approve" | "reject", reason? }. The selfie is deleted either way.
export async function decideVerification(req, res) {
  const user = await User.findById(validId(req.params.id));
  if (!user) throw new HttpError(404, "errors.generic");
  if (user.verification?.status !== "pending") throw new HttpError(409, "errors.generic"); // someone else got there first

  const selfie = user.verification.selfie;
  user.verification = decided(user.verification, req.body, req.user._id);
  await user.save();
  if (selfie?.publicId && cloudinaryConfigured()) {
    await cloudinary.uploader.destroy(selfie.publicId, { type: SELFIE_TYPE, invalidate: true }).catch(() => {});
  }

  const id = String(user._id);
  const approved = req.body.action === "approve";
  emitToUser(id, "verification:update", verificationView(user.verification));
  pushTo(id, (t) => ({
    title: t(approved ? "verify.pushApproved" : "verify.pushRejected"),
    body: t(approved ? "verify.approved" : reasonKey(req.body.reason)),
    data: { type: "verification" },
  })).catch(() => {});

  res.json({ remaining: await User.countDocuments(PENDING) });
}

// ---- Photos held by the automatic check (lib/photoCheck.js) ----

async function countHeldPhotos() {
  const [row] = await User.aggregate([{ $match: HELD }, { $unwind: "$photos" }, { $match: { "photos.status": { $in: HIDDEN } } }, { $count: "n" }]);
  return row?.n ?? 0;
}

// GET /api/admin/photos — held photos, oldest first, each with the person's other photos for comparison
export async function listHeldPhotos(req, res) {
  const rows = await User.aggregate([
    { $match: HELD },
    { $unwind: "$photos" },
    { $match: { "photos.status": { $in: HIDDEN } } },
    { $sort: { "photos.checkedAt": 1 } },
    { $limit: LIST_LIMIT },
  ]);
  const owners = new Map((await User.find({ _id: { $in: rows.map((r) => r._id) } }).select("name birthDate photos createdAt verification").lean()).map((u) => [String(u._id), u]));
  const photos = rows.map((r) => {
    const owner = owners.get(String(r._id));
    return {
      userId: String(r._id),
      name: owner?.name ?? "",
      age: owner?.birthDate ? ageFrom(owner.birthDate.toISOString().slice(0, 10)) : null,
      joinedAt: owner?.createdAt ?? null,
      verified: owner?.verification?.status === "approved",
      url: r.photos.url,
      status: r.photos.status,
      reason: r.photos.reason ?? null,
      scores: r.photos.scores ?? null,
      checkedAt: r.photos.checkedAt ?? null,
      others: (owner?.photos ?? []).filter((p) => p.url !== r.photos.url).map((p) => p.url),
    };
  });
  res.json({ total: await countHeldPhotos(), photos });
}

// POST /api/admin/photos — { userId, url, action: "allow" | "remove" }. Remove deletes it, also on Cloudinary, and
// tells the person.
export async function decidePhoto(req, res) {
  const { userId, url, action } = req.body;
  const user = await User.findById(validId(userId));
  const index = user?.photos.findIndex((p) => p.url === url) ?? -1;
  if (!user || index < 0) throw new HttpError(404, "errors.generic");
  const photo = user.photos[index];
  if (!HIDDEN.includes(photo.status)) throw new HttpError(409, "errors.generic"); // someone else got there first

  if (action === "allow") {
    photo.status = "ok";
    photo.reviewedBy = req.user._id;
    await user.save();
  } else {
    user.photos.splice(index, 1);
    await user.save();
    if (photo.publicId && ownsPublicId(user._id, photo.publicId) && cloudinaryConfigured()) {
      await cloudinary.uploader.destroy(photo.publicId, { invalidate: true }).catch(() => {});
    }
    pushTo(String(user._id), (t) => ({ title: t("photos.removedPush"), body: t("photos.removedPushText"), data: { url: "/profile" } })).catch(() => {});
  }
  emitToUser(String(user._id), "profile:changed", {});
  res.json({ remaining: await countHeldPhotos() });
}

// ---- Test data: the seed profiles (npm run seed / seed:clear), from the website ----

const SEED_MODELS = { User, Like, Match, Message, Block, Report };

async function seedState() {
  const [profiles, realUsers] = await Promise.all([User.countDocuments({ seed: true }), User.countDocuments({ seed: { $ne: true } })]);
  let photos = 0;
  try {
    photos = seedPhotos().total;
  } catch {}
  return {
    profiles: Math.max(0, profiles - 1), // without the test account
    realUsers,
    limit: REAL_USERS_LIMIT,
    // Invented people never go into a database with real users: adding is only allowed before launch
    canSeed: realUsers <= REAL_USERS_LIMIT && photos > 0 && cloudinaryConfigured(),
    photos,
    cloudinary: cloudinaryConfigured(),
    testEmail: TEST_EMAIL,
    job: seedJobs.status(),
  };
}

// GET /api/admin/seed — how many test profiles there are, whether they can be added now, and the running job
export async function seedStatus(req, res) {
  res.json(await seedState());
}

// POST /api/admin/seed — { action: "seed" | "clear" }; runs in the background, the page polls GET /api/admin/seed
export async function runSeed(req, res) {
  const { action } = req.body;
  if (seedJobs.running()) throw new HttpError(409, "errors.generic");
  if (action === "seed" && !(await seedState()).canSeed) throw new HttpError(409, "errors.generic");

  const by = req.user.email;
  seedJobs.start(action, async (progress) => {
    console.log(`Admin ${by}: ${action === "seed" ? "adding" : "removing"} test profiles`);
    return action === "seed" ? seedDatabase(SEED_MODELS, cloudinary, { onProgress: progress }) : clearSeedData(SEED_MODELS, cloudinary);
  });
  res.status(202).json(await seedState());
}

// GET /api/admin/test-error — throws on purpose, so you can see that error reports reach Sentry (admins only)
export function testError() {
  throw new Error("Test error from the admin area (to check that Sentry works)");
}
