// apps/api/scripts/make-admin.js
// npm run admin -- you@example.com            gives an existing account access to the admin page
// npm run admin -- you@example.com --remove   takes it away again
const mongoose = (await import("mongoose")).default;
const { connectDb } = await import("../src/config/db.js");
const { User } = await import("../src/models/User.js");

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();
const remove = args.includes("--remove");
if (!email) {
  console.error("Usage: npm run admin -- you@example.com [--remove]");
  process.exit(1);
}

await connectDb();
try {
  const user = await User.findOneAndUpdate({ email }, { $set: { role: remove ? "user" : "admin" } }, { returnDocument: "after" });
  if (!user) {
    console.error(`No account with ${email}. Sign up first, then run this again.`);
    process.exitCode = 1;
  } else {
    console.log(remove ? `${email} is no longer an admin.` : `${email} is now an admin. Sign in on the website and open /admin.`);
  }
} finally {
  await mongoose.disconnect();
}
