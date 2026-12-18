// apps/api/src/lib/seedRunner.js
// Adding and removing the test profiles, shared by `npm run seed` / `npm run seed:clear` and Admin → Test data.
// Models and the Cloudinary client are passed in, so this can be tested without a database or an account.
import bcrypt from "bcryptjs";
import { buildSeedData, SEED_PASSWORD, TEST_EMAIL } from "./seedData.js";
import { clearSeed, insertSeed } from "./seedStore.js";
import { cloudinaryConfigured, deleteSeedPhotos, findSeedPhotos, uploadSeedPhotos } from "./seedPhotos.js";

export const PHOTO_DIR = new URL("../../scripts/seed-photos/", import.meta.url).pathname;
export const REAL_USERS_LIMIT = 25;

/**
 * Seed profiles are invented people, so they must never land in a live database with real users. Refuse when the
 * database has more than a few real accounts. `force` (SEED_FORCE=1 for the script) overrides it, for a big
 * development database; the admin page never forces.
 */
export async function refuseWithRealUsers(User, { limit = REAL_USERS_LIMIT, force = false } = {}) {
  if (force) return;
  const real = await User.countDocuments({ seed: { $ne: true } });
  if (real > limit) {
    throw new Error(`This database has ${real} real accounts, so it looks like production. Seed data is test data only. (SEED_FORCE=1 to override on a development database.)`);
  }
}

/** The photos to seed with, per gender, and how many there are. */
export function seedPhotos(dir = PHOTO_DIR) {
  const { files, duplicates } = findSeedPhotos(dir);
  const total = files.woman.length + files.man.length + files.nonbinary.length;
  return { files, duplicates, total };
}

/**
 * Removes old seed data, uploads the photos and adds the test profiles and the test account.
 * onProgress(step, done, total) reports "photos" while uploading and "profiles" while writing.
 */
export async function seedDatabase(models, cloudinary, { photoDir = PHOTO_DIR, force = false, onProgress = () => {} } = {}) {
  const { User } = models;
  if (!cloudinaryConfigured()) throw new Error("Cloudinary isn't set up (CLOUDINARY_URL). Every seed profile needs its own photo on Cloudinary.");
  const { files, duplicates, total } = seedPhotos(photoDir);
  if (!total) throw new Error(`No photos found. Put portraits in ${photoDir}women/ and ${photoDir}men/ (one per profile).`);

  await refuseWithRealUsers(User, { force }); // never invented people in the live database
  // A real (non-seed) account with the test email would clash
  if (await User.exists({ email: TEST_EMAIL, seed: { $ne: true } })) {
    throw new Error(`${TEST_EMAIL} already exists as a real account. Delete it or change TEST_EMAIL in src/lib/seedData.js.`);
  }

  const removed = await clearSeed(models);
  const photos = await uploadSeedPhotos(cloudinary, files, (done, all) => onProgress("photos", done, all));
  onProgress("profiles", 0, 1);
  await User.init(); // make sure the 2dsphere index exists before Discover queries

  const data = buildSeedData({ photos });
  const added = await insertSeed(models, data, await bcrypt.hash(SEED_PASSWORD, 10));
  const by = (g) => data.users.filter((u) => u.gender === g && u.email !== TEST_EMAIL).length;
  onProgress("profiles", 1, 1);
  return {
    removed,
    duplicates,
    profiles: data.users.length - 1,
    women: by("woman"),
    men: by("man"),
    nonbinary: by("nonbinary"),
    ...added,
    testEmail: TEST_EMAIL,
  };
}

/** Deletes every seed user and everything they took part in, and their photos on Cloudinary. */
export async function clearSeedData(models, cloudinary) {
  const removed = await clearSeed(models);
  const photos = cloudinaryConfigured() ? await deleteSeedPhotos(cloudinary) : 0;
  return { ...removed, photos };
}
