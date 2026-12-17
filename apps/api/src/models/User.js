// apps/api/src/models/User.js
import mongoose from "mongoose";
import { GENDERS } from "@qup-dating/shared/schemas";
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
const photoSchema = new mongoose.Schema({ url: { type: String, required: true }, publicId: String }, { _id: false });

// A profile prompt: one of the questions in PROMPTS and the person's answer
const promptSchema = new mongoose.Schema({ key: { type: String, enum: PROMPTS, required: true }, answer: { type: String, required: true, maxlength: 150 } }, { _id: false });

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    birthDate: { type: Date, required: true },
    bio: { type: String, default: "", maxlength: 500 },
    gender: { type: String, enum: GENDERS },
    interestedIn: { type: [String], enum: GENDERS, default: [] },
    ageMin: { type: Number, default: 18 },
    ageMax: { type: Number, default: 99 },
    maxDistanceKm: { type: Number, default: 50 },
    worldwide: { type: Boolean, default: false }, // ignore maxDistanceKm in Discover
    photos: { type: [photoSchema], default: [] }, // first = main photo
    prompts: { type: [promptSchema], default: [] },
    interests: { type: [{ type: String, enum: INTEREST_KEYS }], default: [] },
    heightCm: { type: Number, default: null },
    job: { type: String, default: "", maxlength: 60 },
    goal: { type: String, enum: [...GOAL_KEYS, null], default: null },
    languages: { type: [{ type: String, enum: LOCALE_CODES }], default: [] },
    locale: { type: String, enum: LOCALE_CODES, default: "en" },
    location: { type: pointSchema, default: undefined },
    lastActiveAt: { type: Date, default: Date.now },
    pushTokens: { type: [String], default: [], select: false }, // Expo push tokens, one per device
    role: { type: String, enum: ["user", "admin"], default: "user" }, // admins handle reports (npm run admin)
    bannedAt: { type: Date, default: null }, // banned people can't sign in and are hidden everywhere
    banReason: { type: String, default: null },
    sessionVersion: { type: Number, default: 0 }, // part of every session token; +1 signs out all devices
    resetTokenHash: { type: String, select: false }, // SHA-256 of the emailed reset token, never the token itself
    resetTokenExpires: { type: Date, select: false },
    seed: { type: Boolean, default: false, index: true }, // test data from scripts/seed.js
  },
  { timestamps: true }
);

userSchema.index({ location: "2dsphere" });

// Older seed data stored each photo as a plain URL string. Mongoose would silently drop those when loading a
// user (so a match showed no photo), so turn them into { url } before the document is built.
userSchema.pre("init", function (raw) {
  if (Array.isArray(raw?.photos)) raw.photos = raw.photos.map((p) => (typeof p === "string" ? { url: p } : p));
});

export const User = mongoose.model("User", userSchema);
