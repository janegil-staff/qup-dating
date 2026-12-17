// apps/api/src/controllers/verificationController.js
// The person's side of verified profiles: get a pose, upload a selfie, wait for an admin.
import { v2 as cloudinary } from "cloudinary";
import { HttpError } from "../lib/HttpError.js";
import { privateProfile } from "../lib/serialize.js";
import { cloudinaryConfigured } from "../lib/seedPhotos.js";
import { SELFIE_TYPE, canStart, ownsSelfie, pickPose, signSelfieUpload, startExpired } from "../lib/verification.js";

function requireCloudinary() {
  if (!cloudinaryConfigured()) throw new HttpError(503, "errors.photoUpload");
}

// POST /api/verification/start — picks a pose and signs one selfie upload
export async function start(req, res) {
  requireCloudinary();
  const v = req.user.verification ?? {};
  if (!canStart(v)) throw new HttpError(409, "errors.generic");
  if (!req.user.photos.length) throw new HttpError(400, "errors.verifyNeedsPhoto");

  const pose = pickPose(v.pose);
  req.user.set("verification.pose", pose);
  req.user.set("verification.startedAt", new Date());
  await req.user.save();
  res.json({ pose, upload: signSelfieUpload(cloudinary, req.user._id) });
}

// POST /api/verification — { publicId } after the selfie upload; sends it for review
export async function submit(req, res) {
  requireCloudinary();
  const v = req.user.verification ?? {};
  const { publicId } = req.body;
  if (!canStart(v)) throw new HttpError(409, "errors.generic");
  if (startExpired(v)) throw new HttpError(400, "errors.verifyExpired");
  if (!ownsSelfie(req.user._id, publicId)) throw new HttpError(403, "errors.photoUpload");

  let resource;
  try {
    resource = await cloudinary.api.resource(publicId, { resource_type: "image", type: SELFIE_TYPE });
  } catch {
    throw new HttpError(400, "errors.photoUpload");
  }

  req.user.verification = {
    status: "pending",
    pose: v.pose,
    selfie: { publicId, version: resource.version },
    submittedAt: new Date(),
  };
  await req.user.save();
  res.status(201).json({ user: privateProfile(req.user) });
}
