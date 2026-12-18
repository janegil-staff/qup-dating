// apps/api/src/models/User.js
import mongoose from "mongoose";
import { GENDERS, VERIFY_POSE_KEYS, VERIFY_REASONS, VERIFY_STATUSES } from "@qup-dating/shared/schemas";
import { LOCALE_CODES } from "@qup-dating/shared/languages";
import { GOAL_KEYS, INTEREST_KEYS, PROMPTS } from "@qup-dating/shared/profile-options";

// GeoJSON point. No defaults, so users without a location stay out of the 2dsphere index.
const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true, default: undefined }, // [lng, lat]
  },
  { _id: false }
);

// A profile photo. publicId is set for photos the user uploaded, so they can be deleted on Cloudinary.
// status: the automatic check (lib/photoCheck.js). Only "ok" photos are shown to others; seed and older photos have none.
const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: String,
    status: { type: String, enum: ["ok", "review", "rejected"] },
    reason: String, // why it's held: nudity, gore, suggestive, checkFailed
    scores: { explicit: Number, suggestive: Number, gore: Number },
    checkedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { _id: false }
);

// A profile prompt: one of the questions in PROMPTS and the person's answer
const promptSchema = new mongoose.Schema({ key: { type: String, enum: PROMPTS, required: true }, answer: { type: String, required: true, maxlength: 150 } }, { _id: false });

// Verified profile. The selfie is kept only while it waits for review (seed data uses a plain url).
const verificationSchema = new mongoose.Schema(
  {
    status: { type: String, enum: VERIFY_STATUSES, default: "none" },
    pose: { type: String, enum: [...VERIFY_POSE_KEYS, null], default: null },
    startedAt: Date, // when the pose was handed out; the selfie must follow within an hour
    selfie: { publicId: String, version: Number, url: String },
    submittedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reason: { type: String, enum: [...VERIFY_REASONS, null], default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false }, // none for accounts made with Google or Apple
    passwordSet: { type: Boolean, default: true }, // false until a Google/Apple account sets a password (forgot password)
    googleId: { type: String, unique: true, sparse: true }, // "sub" from Google
    appleId: { type: String, unique: true, sparse: true }, // "sub" from Apple
    name: { type: String, required: true, trim: true, maxlength: 50 },
    birthDate: { type: Date, required: true },
    bio: { type: String, default: "", maxlength: 500 },
    gender: { type: String, enum: GENDERS },
    interestedIn: { type: [String], enum: GENDERS, default: [] },
    ageMin: { type: Number, default: 18 },
    ageMax: { type: Number, default: 99 },
    maxDistanceKm: { type: Number, default: 50 },
    worldwide: { type: Boolean, default: true }, // ignore maxDistanceKm in Discover (people near you still come first)
    photos: { type: [photoSchema], default: [] }, // first = main photo
    prompts: { type: [promptSchema], default: [] },
    interests: { type: [{ type: String, enum: INTEREST_KEYS }], default: [] },
    heightCm: { type: Number, default: null },
    job: { type: String, default: "", maxlength: 60 },
    goal: { type: String, enum: [...GOAL_KEYS, null], default: null },
    languages: { type: [{ type: String, enum: LOCALE_CODES }], default: [] },
    locale: { type: String, enum: LOCALE_CODES, default: "en" },
    location: { type: pointSchema, default: undefined },
    locationSource: { type: String, enum: ["city", "device", null], default: null }, // a chosen city, or the phone's position
    place: { type: new mongoose.Schema({ name: String, country: String }, { _id: false }), default: null }, // shown as "Oslo, Norway"
    lastActiveAt: { type: Date, default: Date.now },
    pushTokens: { type: [String], default: [], select: false }, // Expo push tokens, one per device
    role: { type: String, enum: ["user", "admin"], default: "user" }, // admins handle reports (npm run admin)
    verification: { type: verificationSchema, default: () => ({}) },
    bannedAt: { type: Date, default: null }, // banned people can't sign in and are hidden everywhere
    banReason: { type: String, default: null },
    sessionVersion: { type: Number, default: 0 }, // part of every session token; +1 signs out all devices
    // Email/password accounts can confirm their email with a code, for a badge (false until then). Older accounts and Google/Apple ones count as confirmed.
    emailVerified: { type: Boolean, default: true },
    pendingEmail: { type: String, select: false }, // a new address waiting for its code (account settings)
    paused: { type: Boolean, default: false },
    onboarded: { type: Boolean, default: true }, // false for new accounts until the guided setup is finished or skipped
    allowCalls: { type: Boolean, default: true }, // false: matches can't video call you (and you can't call them)
    showActive: { type: Boolean, default: true }, // false: others don't see "Active now/today" or the green dot
    // Push notifications, by kind (settings). The phone's own settings can still turn all of them off.
    notify: {
      type: new mongoose.Schema({ messages: { type: Boolean, default: true }, matches: { type: Boolean, default: true }, likes: { type: Boolean, default: true } }, { _id: false }),
      default: () => ({}),
    }, // hidden from Discover, picks and Likes You; matches and chats go on
    appleRefreshToken: { type: String, select: false }, // encrypted; revoked at Apple when the account is deleted (lib/appleTokens.js)
    emailCodeHash: { type: String, select: false }, // SHA-256 of the emailed code, never the code itself
    emailCodeExpires: { type: Date, select: false },
    emailCodeAttempts: { type: Number, select: false },
    resetTokenHash: { type: String, select: false }, // SHA-256 of the emailed reset token, never the token itself
    resetTokenExpires: { type: Date, select: false },
    seed: { type: Boolean, default: false, index: true }, // test data from scripts/seed.js
  },
  { timestamps: true }
);

userSchema.index({ location: "2dsphere" });
userSchema.index({ "verification.status": 1, "verification.submittedAt": 1 }); // the admin's review queue

// Older seed data stored each photo as a plain URL string. Mongoose would silently drop those when loading a
// user (so a match showed no photo), so turn them into { url } before the document is built.
userSchema.pre("init", function (raw) {
  if (Array.isArray(raw?.photos)) raw.photos = raw.photos.map((p) => (typeof p === "string" ? { url: p } : p));
});

export const User = mongoose.model("User", userSchema);
