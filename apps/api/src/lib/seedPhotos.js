// apps/api/src/lib/seedPhotos.js
// Seed profile photos: read from apps/api/scripts/seed-photos/{women,men,nonbinary}, uploaded to
// Cloudinary in their own folder so seed:clear can remove them all. The Cloudinary client is
// passed in, so this can be tested without an account.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const SEED_FOLDER = "qup-dating/seed";
export const GENDER_FOLDERS = { woman: "women", man: "men", nonbinary: "nonbinary" };
const IMAGE = /\.(jpe?g|png|webp|avif)$/i;

/** True when Cloudinary credentials are in the environment. */
export const cloudinaryConfigured = (env = process.env) =>
  Boolean(env.CLOUDINARY_URL || (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET));

/**
 * Finds the photos per gender, sorted by file name. The same image twice (also under another
 * name, or in another folder) is only used once, so every seeded person gets a photo of their own.
 * Returns { files: { woman: [...], man: [...], nonbinary: [...] }, duplicates: [[skipped, sameAs], ...] }.
 */
export function findSeedPhotos(dir) {
  const files = { woman: [], man: [], nonbinary: [] };
  const duplicates = [];
  const seen = new Map(); // content hash → first file

  for (const [gender, folder] of Object.entries(GENDER_FOLDERS)) {
    const full = path.join(dir, folder);
    if (!existsSync(full)) continue;
    for (const name of readdirSync(full).filter((f) => IMAGE.test(f)).sort()) {
      const file = path.join(full, name);
      const hash = createHash("sha1").update(readFileSync(file)).digest("hex");
      if (seen.has(hash)) {
        duplicates.push([file, seen.get(hash)]);
        continue;
      }
      seen.set(hash, file);
      files[gender].push(file);
    }
  }
  return { files, duplicates };
}

/**
 * Uploads every photo (the same public id every time, so re-seeding overwrites instead of piling up)
 * and returns the URLs per gender, in the same order, sized and face-cropped for profile cards.
 */
export async function uploadSeedPhotos(cloudinary, files, onProgress = () => {}) {
  const urls = { woman: [], man: [], nonbinary: [] };
  const total = Object.values(files).flat().length;
  let done = 0;

  for (const [gender, list] of Object.entries(files)) {
    for (const file of list) {
      const name = path.basename(file).replace(/\.[^.]+$/, "");
      // The folder is part of the public id (works with both fixed and dynamic folder accounts),
      // and asset_folder puts it in that folder in the Cloudinary console too
      const res = await cloudinary.uploader.upload(file, {
        public_id: `${SEED_FOLDER}/${GENDER_FOLDERS[gender]}/${name}`,
        asset_folder: `${SEED_FOLDER}/${GENDER_FOLDERS[gender]}`,
        overwrite: true,
        resource_type: "image",
      });
      urls[gender].push(
        cloudinary.url(res.public_id, {
          secure: true,
          version: res.version,
          transformation: [{ width: 900, height: 1200, crop: "fill", gravity: "face" }, { fetch_format: "auto", quality: "auto" }],
        })
      );
      onProgress(++done, total);
    }
  }
  return urls;
}

/** Deletes every image in the seed folder, then the folders. Returns how many images went. */
export async function deleteSeedPhotos(cloudinary) {
  let deleted = 0;
  let res;
  do {
    res = await cloudinary.api.delete_resources_by_prefix(`${SEED_FOLDER}/`, res?.next_cursor ? { next_cursor: res.next_cursor } : {});
    deleted += Object.keys(res.deleted ?? {}).length;
  } while (res.next_cursor || res.partial);
  // Subfolders first, then the seed folder; any of them may already be gone
  for (const folder of [...Object.values(GENDER_FOLDERS).map((f) => `${SEED_FOLDER}/${f}`), SEED_FOLDER]) {
    await cloudinary.api.delete_folder(folder).catch(() => {});
  }
  return deleted;
}
