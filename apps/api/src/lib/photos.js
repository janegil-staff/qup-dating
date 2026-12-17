// apps/api/src/lib/photos.js
// Profile photos on Cloudinary. The browser/app uploads straight to Cloudinary with a signature from
// us, so the API never handles image files. Each upload gets a public id inside the user's own folder,
// which is how we check later that a photo really belongs to them.
// The Cloudinary client is passed in, so this can be tested without an account.
import { randomBytes } from "node:crypto";

export const MAX_PHOTOS = 6;
export const USERS_FOLDER = "qup-dating/users";

export const userFolder = (userId) => `${USERS_FOLDER}/${userId}`;
export const ownsPublicId = (userId, publicId) =>
  typeof publicId === "string" && publicId.startsWith(`${userFolder(userId)}/`) && !publicId.includes("..");

/** Everything the client needs for one signed upload to Cloudinary. */
export function signUpload(cloudinary, userId, now = Date.now()) {
  return signUploadTo(cloudinary, `${userFolder(userId)}/${randomId()}`, userFolder(userId), now);
}

export const randomId = () => randomBytes(9).toString("base64url");

/** A signed upload to exactly this public id, shown in this Cloudinary folder. */
export function signUploadTo(cloudinary, publicId, assetFolder, now = Date.now(), extra = {}) {
  const { cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret } = cloudinary.config();
  const timestamp = Math.floor(now / 1000);
  const params = { public_id: publicId, asset_folder: assetFolder, timestamp, ...extra }; // extra: e.g. { type }
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    apiKey,
    signature: cloudinary.utils.api_sign_request(params, apiSecret),
    ...params,
  };
}

/** Face-cropped 3:4, compressed, in the best format for each browser/phone. */
export const photoUrl = (cloudinary, publicId, version) =>
  cloudinary.url(publicId, {
    secure: true,
    version,
    transformation: [{ width: 900, height: 1200, crop: "fill", gravity: "face" }, { fetch_format: "auto", quality: "auto" }],
  });

/** Moves photos into a new order. `order` lists the current positions, e.g. [2, 0, 1]. */
export function reorder(photos, order) {
  const valid = Array.isArray(order) && order.length === photos.length && new Set(order).size === order.length && order.every((i) => Number.isInteger(i) && i >= 0 && i < photos.length);
  if (!valid) return null;
  return order.map((i) => photos[i]);
}
