// apps/api/scripts/seed-clear.js
// npm run seed:clear — deletes all seed users and everything they took part in
// (likes both ways, matches and their messages, blocks, reports), and their photos on Cloudinary.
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
const { clearSeed } = await import("../src/lib/seedStore.js");
const { cloudinaryConfigured, deleteSeedPhotos, SEED_FOLDER } = await import("../src/lib/seedPhotos.js");

await connectDb();
try {
  const r = await clearSeed({ User, Like, Match, Message, Block, Report });
  console.log(
    r.users
      ? `Deleted ${r.users} seed users, ${r.likes} likes, ${r.matches} matches, ${r.messages} messages, ${r.blocks} blocks and ${r.reports} reports.`
      : "No seed users found."
  );

  if (cloudinaryConfigured()) {
    const n = await deleteSeedPhotos(cloudinary);
    console.log(n ? `Deleted ${n} seed photos from Cloudinary (${SEED_FOLDER}).` : "No seed photos on Cloudinary.");
  }
} finally {
  await mongoose.disconnect();
}
