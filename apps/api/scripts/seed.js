// apps/api/scripts/seed.js
// npm run seed — removes old seed data, then adds test profiles around Oslo and a test account.
// Every person gets their own photo from scripts/seed-photos/{women,men,nonbinary}, uploaded to
// Cloudinary (folder qup-dating/seed). The number of profiles follows the number of photos.
import { refuseInProduction, refuseWithRealUsers } from "./seedGuard.js";
refuseInProduction();

const bcrypt = (await import("bcryptjs")).default;
const mongoose = (await import("mongoose")).default;
const { v2: cloudinary } = await import("cloudinary");
const { connectDb } = await import("../src/config/db.js");
const { User } = await import("../src/models/User.js");
const { Like } = await import("../src/models/Like.js");
const { Match } = await import("../src/models/Match.js");
const { Message } = await import("../src/models/Message.js");
const { Block } = await import("../src/models/Block.js");
const { Report } = await import("../src/models/Report.js");
const { buildSeedData, SEED_PASSWORD, TEST_EMAIL } = await import("../src/lib/seedData.js");
const { clearSeed, insertSeed } = await import("../src/lib/seedStore.js");
const { cloudinaryConfigured, findSeedPhotos, uploadSeedPhotos } = await import("../src/lib/seedPhotos.js");

const models = { User, Like, Match, Message, Block, Report };
const photoDir = new URL("./seed-photos/", import.meta.url).pathname;

// Check the photos before touching the database
if (!cloudinaryConfigured()) {
  console.error("CLOUDINARY_URL is missing in apps/api/.env. Every seed profile needs its own photo on Cloudinary.");
  process.exit(1);
}
const { files, duplicates } = findSeedPhotos(photoDir);
for (const [skipped, sameAs] of duplicates) console.warn(`Skipping ${skipped}: same image as ${sameAs}`);
const counts = Object.fromEntries(Object.entries(files).map(([g, list]) => [g, list.length]));
if (counts.woman + counts.man + counts.nonbinary === 0) {
  console.error(`No photos found. Put portraits in ${photoDir}women/ and ${photoDir}men/ (one per profile).`);
  process.exit(1);
}

await connectDb();
try {
  await refuseWithRealUsers(User); // never invented people in the live database

  // A real (non-seed) account with the test email would clash
  if (await User.exists({ email: TEST_EMAIL, seed: { $ne: true } })) {
    throw new Error(`${TEST_EMAIL} already exists as a real account. Delete it or change TEST_EMAIL in src/lib/seedData.js.`);
  }

  const removed = await clearSeed(models);
  if (removed.users) console.log(`Removed old seed data: ${removed.users} users, ${removed.likes} likes, ${removed.matches} matches, ${removed.messages} messages`);

  const total = counts.woman + counts.man + counts.nonbinary;
  const photos = await uploadSeedPhotos(cloudinary, files, (done) => process.stdout.write(`\rUploading photos to Cloudinary: ${done}/${total}`));
  process.stdout.write("\n");

  await User.init(); // make sure the 2dsphere index exists before Discover queries

  const data = buildSeedData({ photos });
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  const added = await insertSeed(models, data, passwordHash);
  const by = (g) => data.users.filter((u) => u.gender === g && u.email !== TEST_EMAIL).length;
  const profiles = data.users.length - 1;

  console.log(`Added ${profiles} profiles (${by("woman")} women, ${by("man")} men, ${by("nonbinary")} non-binary), each with their own photo, plus the test account.`);
  console.log(`${added.likes} likes, ${added.matches} matches with ${added.messages} messages, and ${added.reports} open reports for the admin page.`);
  console.log("");
  console.log(`  Sign in as ${TEST_EMAIL} / ${SEED_PASSWORD}`);
  console.log("  Several people in Discover already like you, so liking them back gives a match.");
  console.log("  Remove everything again with: npm run seed:clear");
} finally {
  await mongoose.disconnect();
}
