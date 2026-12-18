// apps/api/scripts/seed-clear.js
// npm run seed:clear — deletes all seed users and everything they took part in
// (likes both ways, matches and their messages, blocks, reports), and their photos on Cloudinary.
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
const { clearSeedData } = await import("../src/lib/seedRunner.js");
const { SEED_FOLDER } = await import("../src/lib/seedPhotos.js");

await connectDb();
try {
  const r = await clearSeedData({ User, Like, Match, Message, Block, Report }, cloudinary);
  console.log(
    r.users
      ? `Deleted ${r.users} seed users, ${r.likes} likes, ${r.matches} matches, ${r.messages} messages, ${r.blocks} blocks and ${r.reports} reports.`
      : "No seed users found."
  );
  console.log(r.photos ? `Deleted ${r.photos} seed photos from Cloudinary (${SEED_FOLDER}).` : "No seed photos on Cloudinary.");
} finally {
  await mongoose.disconnect();
}
