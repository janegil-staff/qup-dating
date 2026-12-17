// apps/api/scripts/seed.js
// npm run seed — removes old seed data, then adds ~50 test profiles around Oslo and a test account.
// Profile photos are uploaded to Cloudinary (folder qup-dating/seed) when CLOUDINARY_URL is set.
import { refuseInProduction } from "./seedGuard.js";
refuseInProduction();

const { readdirSync } = await import("node:fs");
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
const { cloudinaryConfigured, uploadSeedPhotos } = await import("../src/lib/seedPhotos.js");

const models = { User, Like, Match, Message, Block, Report };
const photoDir = new URL("./seed-photos/", import.meta.url).pathname;

await connectDb();
try {
  // A real (non-seed) account with the test email would clash
  if (await User.exists({ email: TEST_EMAIL, seed: { $ne: true } })) {
    throw new Error(`${TEST_EMAIL} already exists as a real account. Delete it or change TEST_EMAIL in src/lib/seedData.js.`);
  }

  const removed = await clearSeed(models);
  if (removed.users) console.log(`Removed old seed data: ${removed.users} users, ${removed.likes} likes, ${removed.matches} matches, ${removed.messages} messages`);

  let photos = {};
  if (cloudinaryConfigured()) {
    const files = readdirSync(photoDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => photoDir + f);
    console.log(`Uploading ${files.length} seed photos to Cloudinary…`);
    photos = await uploadSeedPhotos(cloudinary, files);
  } else {
    console.warn("CLOUDINARY_URL is not set, so seed profiles get no photos (the apps show initials).");
  }

  await User.init(); // make sure the 2dsphere index exists before Discover queries

  const data = buildSeedData({ photos });
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  const added = await insertSeed(models, data, passwordHash);
  const withPhotos = data.users.filter((u) => u.photos.length).length;

  console.log(`Added ${added.users} users (${withPhotos} with photos), ${added.likes} likes, ${added.matches} match with ${added.messages} messages.`);
  console.log("");
  console.log(`  Sign in as ${TEST_EMAIL} / ${SEED_PASSWORD}`);
  console.log("  Several people in Discover already like you, so liking them back gives a match.");
  console.log("  Remove everything again with: npm run seed:clear");
} finally {
  await mongoose.disconnect();
}
