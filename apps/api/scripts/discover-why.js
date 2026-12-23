// apps/api/scripts/discover-why.js
// npm run discover:why -- you@example.com
// Why does (or doesn't) this account see people in Discover? Counts who is left after each rule. Only reads.
const mongoose = (await import("mongoose")).default;
const { connectDb } = await import("../src/config/db.js");
const { User } = await import("../src/models/User.js");
const { Like } = await import("../src/models/Like.js");
const { HAS_VISIBLE_PHOTO } = await import("../src/lib/photoCheck.js");
const { baseFilter, findPeople } = await import("../src/controllers/discoverController.js");

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run discover:why -- you@example.com");
  process.exit(1);
}

mongoose.set("autoIndex", false); // look, don't touch
mongoose.set("autoCreate", false);
await connectDb();
try {
  const me = await User.findOne({ email });
  if (!me) throw new Error(`No account with ${email} in this database.`);
  console.log(`\nLooking for ${me.interestedIn.join(", ") || "anyone"}, aged ${me.ageMin}-${me.ageMax}, ${me.worldwide ? "worldwide" : `within ${me.maxDistanceKm} km`}`);
  console.log(`Location: ${me.location?.coordinates?.length ? "set" : "NOT set (the website asks for it before showing anyone)"}\n`);

  const decided = await Like.find({ from: me._id }).distinct("to");
  const all = await baseFilter(me, decided);
  const steps = [
    ["Other accounts", { _id: { $ne: me._id } }],
    ["not banned or paused", { bannedAt: null, paused: { $ne: true } }],
    ["have a photo", { "photos.0": { $exists: true } }],
    ["photo is approved, not held by the photo check", HAS_VISIBLE_PHOTO],
    ["a gender you look for", all.gender ? { gender: all.gender } : {}],
    ["they look for your gender", all.interestedIn ? { interestedIn: all.interestedIn } : {}],
    ["in your age range", { birthDate: all.birthDate }],
    ["not already liked, passed or blocked", { _id: all._id }],
  ];
  const rules = [];
  for (const [label, rule] of steps) {
    rules.push(rule);
    console.log(String(await User.countDocuments({ $and: rules })).padStart(6), label);
  }
  const shown = await findPeople(me, all, 1000);
  console.log(String(shown.length).padStart(6), "shown in Discover (after distance)\n");
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
