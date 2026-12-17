// apps/api/scripts/seed.js
// npm run seed — removes old seed data, then adds ~50 test profiles around Oslo and a test account.
import { refuseInProduction } from "./seedGuard.js";
refuseInProduction();

const bcrypt = (await import("bcryptjs")).default;
const mongoose = (await import("mongoose")).default;
const { connectDb } = await import("../src/config/db.js");
const { User } = await import("../src/models/User.js");
const { Like } = await import("../src/models/Like.js");
const { Match } = await import("../src/models/Match.js");
const { Message } = await import("../src/models/Message.js");
const { Block } = await import("../src/models/Block.js");
const { Report } = await import("../src/models/Report.js");
const { buildSeedData, SEED_PASSWORD, TEST_EMAIL } = await import("../src/lib/seedData.js");
const { clearSeed, insertSeed } = await import("../src/lib/seedStore.js");

const models = { User, Like, Match, Message, Block, Report };

await connectDb();
try {
  // A real (non-seed) account with the test email would clash
  if (await User.exists({ email: TEST_EMAIL, seed: { $ne: true } })) {
    throw new Error(`${TEST_EMAIL} already exists as a real account. Delete it or change TEST_EMAIL in src/lib/seedData.js.`);
  }

  const removed = await clearSeed(models);
  if (removed.users) console.log(`Removed old seed data: ${removed.users} users, ${removed.likes} likes, ${removed.matches} matches, ${removed.messages} messages`);

  await User.init(); // make sure the 2dsphere index exists before Discover queries

  const data = buildSeedData({ photoBaseUrl: process.env.SEED_PHOTO_BASE_URL ?? "http://localhost:3000/landing" });
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  const added = await insertSeed(models, data, passwordHash);

  console.log(`Added ${added.users} users, ${added.likes} likes, ${added.matches} match with ${added.messages} messages.`);
  console.log("");
  console.log(`  Sign in as ${TEST_EMAIL} / ${SEED_PASSWORD}`);
  console.log("  Several people in Discover already like you, so liking them back gives a match.");
  console.log("  Remove everything again with: npm run seed:clear");
} finally {
  await mongoose.disconnect();
}
