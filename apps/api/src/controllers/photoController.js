// apps/api/src/controllers/photoController.js
import { v2 as cloudinary } from "cloudinary";
import { HttpError } from "../lib/HttpError.js";
import { privateProfile } from "../lib/serialize.js";
import { MAX_PHOTOS, ownsPublicId, photoUrl, reorder, signUpload } from "../lib/photos.js";
import { cloudinaryConfigured } from "../lib/seedPhotos.js";
import { checkPhoto } from "../lib/photoCheck.js";

function requireCloudinary() {
  if (!cloudinaryConfigured()) throw new HttpError(503, "errors.photoUpload");
}

// POST /api/photos/sign — permission for one direct upload to Cloudinary
export function sign(req, res) {
  requireCloudinary();
  if (req.user.photos.length >= MAX_PHOTOS) throw new HttpError(400, "errors.photoLimit");
  res.json(signUpload(cloudinary, req.user._id));
}

// POST /api/photos — { publicId } after the upload finished; checks it on Cloudinary, runs the automatic photo
// check, and adds it. Photos held by the check are only shown to their owner (check.status: review | rejected).
export async function addPhoto(req, res) {
  requireCloudinary();
  const { publicId } = req.body;
  if (!ownsPublicId(req.user._id, publicId)) throw new HttpError(403, "errors.photoUpload");
  if (req.user.photos.length >= MAX_PHOTOS) throw new HttpError(400, "errors.photoLimit");
  if (req.user.photos.some((p) => p.publicId === publicId)) return res.json({ user: privateProfile(req.user) });

  let resource;
  try {
    resource = await cloudinary.api.resource(publicId, { resource_type: "image" });
  } catch {
    throw new HttpError(400, "errors.photoUpload");
  }

  const url = photoUrl(cloudinary, publicId, resource.version);
  const check = await checkPhoto(url);
  req.user.photos.push({ publicId, url, status: check.status, reason: check.reason ?? undefined, scores: check.scores ?? undefined, checkedAt: new Date() });
  await req.user.save();
  res.status(201).json({ user: privateProfile(req.user), check: { status: check.status } });
}

// DELETE /api/photos/:index — removes the photo, and the image on Cloudinary
export async function deletePhoto(req, res) {
  const index = Number(req.params.index);
  const photo = req.user.photos[index];
  if (!Number.isInteger(index) || !photo) throw new HttpError(404, "errors.generic");

  req.user.photos.splice(index, 1);
  await req.user.save();
  if (photo.publicId && ownsPublicId(req.user._id, photo.publicId) && cloudinaryConfigured()) {
    await cloudinary.uploader.destroy(photo.publicId, { invalidate: true }).catch(() => {}); // already gone is fine
  }
  res.json({ user: privateProfile(req.user) });
}

// PUT /api/photos/order — { order: [2, 0, 1] }; the first photo is the main photo
export async function orderPhotos(req, res) {
  const next = reorder(req.user.photos.map((p) => p.toObject()), req.body.order);
  if (!next) throw new HttpError(400, "errors.generic");
  req.user.photos = next;
  await req.user.save();
  res.json({ user: privateProfile(req.user) });
}
