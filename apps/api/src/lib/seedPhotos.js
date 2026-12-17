// apps/api/src/lib/seedPhotos.js
// Seed profile photos on Cloudinary, in their own folder so seed:clear can remove them all.
// The Cloudinary client is passed in, so this can be tested without an account.
import path from "node:path";

export const SEED_FOLDER = "qup-dating/seed";

/** True when Cloudinary credentials are in the environment. */
export const cloudinaryConfigured = (env = process.env) =>
  Boolean(env.CLOUDINARY_URL || (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET));

/**
 * Uploads each file (same public id every time, so re-seeding overwrites instead of piling up)
 * and returns { "profile-1.jpg": "https://res.cloudinary.com/…", … }, sized for profile cards.
 */
export async function uploadSeedPhotos(cloudinary, files) {
  const urls = {};
  for (const file of files) {
    const name = path.basename(file);
    // The folder is part of the public id (works with both fixed and dynamic folder accounts),
    // and asset_folder puts it in that folder in the Cloudinary console too
    const res = await cloudinary.uploader.upload(file, {
      public_id: `${SEED_FOLDER}/${name.replace(/\.[^.]+$/, "")}`,
      asset_folder: SEED_FOLDER,
      overwrite: true,
      resource_type: "image",
    });
    urls[name] = cloudinary.url(res.public_id, {
      secure: true,
      version: res.version,
      transformation: [{ width: 900, height: 1200, crop: "fill", gravity: "face" }, { fetch_format: "auto", quality: "auto" }],
    });
  }
  return urls;
}

/** Deletes every image in the seed folder, then the folder itself. Returns how many images went. */
export async function deleteSeedPhotos(cloudinary) {
  let deleted = 0;
  let res;
  do {
    res = await cloudinary.api.delete_resources_by_prefix(`${SEED_FOLDER}/`, res?.next_cursor ? { next_cursor: res.next_cursor } : {});
    deleted += Object.keys(res.deleted ?? {}).length;
  } while (res.next_cursor || res.partial);
  await cloudinary.api.delete_folder(SEED_FOLDER).catch(() => {}); // already gone or never made
  return deleted;
}
