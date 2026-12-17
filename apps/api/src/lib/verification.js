// apps/api/src/lib/verification.js
// Verified profiles. The API picks a pose, the person uploads a selfie copying it straight to Cloudinary,
// and an admin compares it with their profile photos. Selfies are "authenticated" on Cloudinary (only
// viewable through signed links, so only the admin page can show them) and are deleted after review.
// The Cloudinary client is passed in, so this can be tested without an account.
import { randomInt } from "node:crypto";
import { ageFrom, VERIFY_POSE_KEYS } from "@qup-dating/shared/schemas";
import { randomId, signUploadTo } from "./photos.js";

export const VERIFY_FOLDER = "qup-dating/verify";
export const SELFIE_TYPE = "authenticated";
/** How long the pose from /verification/start is valid. */
export const START_VALID_MS = 60 * 60 * 1000;

export const verifyFolder = (userId) => `${VERIFY_FOLDER}/${userId}`;
export const ownsSelfie = (userId, publicId) =>
  typeof publicId === "string" && publicId.startsWith(`${verifyFolder(userId)}/`) && !publicId.includes("..");

/** A random pose, never the same as last time (so a retry needs a new selfie). */
export function pickPose(previous, rand = randomInt) {
  const options = VERIFY_POSE_KEYS.filter((k) => k !== previous);
  return options[rand(options.length)];
}

/** Can they start (again)? Not while waiting for review or once verified. */
export const canStart = (v) => !["pending", "approved"].includes(v?.status);

/** Has the pose from /verification/start run out? */
export const startExpired = (v, now = Date.now()) => !v?.pose || !v?.startedAt || now - new Date(v.startedAt).getTime() > START_VALID_MS;

/** A signed upload for one selfie in the user's private verify folder. */
export const signSelfieUpload = (cloudinary, userId, now = Date.now()) =>
  signUploadTo(cloudinary, `${verifyFolder(userId)}/${randomId()}`, verifyFolder(userId), now, { type: SELFIE_TYPE });

/** A signed link to the selfie, for the admin page. Seed data uses a plain url instead. */
export function selfieUrl(cloudinary, selfie) {
  if (!selfie) return null;
  if (!selfie.publicId) return selfie.url ?? null;
  return cloudinary.url(selfie.publicId, {
    type: SELFIE_TYPE,
    sign_url: true,
    secure: true,
    version: selfie.version,
    transformation: [{ width: 1000, height: 1000, crop: "limit" }, { fetch_format: "auto", quality: "auto" }],
  });
}

/** What the signed-in user sees about their own verification. */
export function verificationView(v) {
  const status = v?.status ?? "none";
  return {
    status,
    pose: status === "pending" ? v.pose : null,
    reason: status === "rejected" ? (v.reason ?? null) : null,
  };
}

/** One person waiting for review, for the admin page. `urlFor(selfie)` gives the selfie link. */
export function reviewView(user, urlFor) {
  const v = user.verification ?? {};
  return {
    id: String(user._id),
    name: user.name,
    age: ageFrom(new Date(user.birthDate).toISOString().slice(0, 10)),
    photos: (user.photos ?? []).map((p) => (typeof p === "string" ? p : p.url)),
    pose: v.pose,
    selfie: urlFor(v.selfie),
    submittedAt: v.submittedAt ?? null,
    joinedAt: user.createdAt ?? null,
  };
}

/** The verification after an admin's decision. The selfie itself is gone from here on. */
export function decided(v, { action, reason }, adminId, now = new Date()) {
  return {
    status: action === "approve" ? "approved" : "rejected",
    pose: v.pose,
    reason: action === "reject" ? reason : null,
    submittedAt: v.submittedAt,
    reviewedAt: now,
    reviewedBy: adminId,
  };
}

/** Texts key for a reason: "pose" → "verify.reasonPose" */
export const reasonKey = (reason) => `verify.reason${reason.charAt(0).toUpperCase()}${reason.slice(1)}`;
