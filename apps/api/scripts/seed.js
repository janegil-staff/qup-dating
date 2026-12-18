// apps/api/scripts/seed.js
// npm run seed — removes old seed data, then adds test profiles around Oslo and a test account.
// Every person gets their own photo from scripts/seed-photos/{women,men,nonbinary}, uploaded to
// Cloudinary (folder qup-dating/seed). The number of profiles follows the number of photos.
// The same can be done from the website: Admin → Test data.
import { refuseInProduction } from "./seedGuard.js";
refuseInProduction();

const mongoose = (await import("mongoose")).default;
const { v2: cloudinary } = await import("cloudinary");
const { connectDb } = await import("../src/config/db.js");
const { User } = await import("../src/models/User.js");
const { Like } = await import("../src/models/Like.js");
const { Match } = await import("../src/models/Match.js");
const { Message } = await import("../src/models/Message.js");
const { Block } = await import("../src/models/Block.js");
const { Report } = await import("../src/models/Report.js");
const { SEED_PASSWORD } = await import("../src/lib/seedData.js");
const { seedDatabase, seedPhotos } = await import("../src/lib/seedRunner.js");

// Check the photos before touching the database
const { duplicates, total } = seedPhotos();
for (const [skipped, sameAs] of duplicates) console.warn(`Skipping ${skipped}: same image as ${sameAs}`);

await connectDb();
try {
  const r = await seedDatabase({ User, Like, Match, Message, Block, Report }, cloudinary, {
    force: process.env.SEED_FORCE === "1",
    onProgress: (step, done) => step === "photos" && process.stdout.write(`\rUploading photos to Cloudinary: ${done}/${total}`),
  });
  process.stdout.write("\n");
  if (r.removed.users) console.log(`Removed old seed data: ${r.removed.users} users, ${r.removed.likes} likes, ${r.removed.matches} matches, ${r.removed.messages} messages`);
  console.log(`Added ${r.profiles} profiles (${r.women} women, ${r.men} men, ${r.nonbinary} non-binary), each with their own photo, plus the test account.`);
  console.log(`${r.likes} likes, ${r.matches} matches with ${r.messages} messages, and ${r.reports} open reports for the admin page.`);
  console.log("");
  console.log(`  Sign in as ${r.testEmail} / ${SEED_PASSWORD}`);
  console.log("  Several people in Discover already like you, so liking them back gives a match.");
  console.log("  Remove everything again with: npm run seed:clear");
} catch (err) {
  process.stdout.write("\n");
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
