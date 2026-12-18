// apps/api/scripts/seedGuard.js
// Seed scripts only run against development databases. (Admin → Test data has its own check: it refuses a
// database with real users, see src/lib/seedRunner.js.)
export { REAL_USERS_LIMIT, refuseWithRealUsers } from "../src/lib/seedRunner.js";

export function refuseInProduction() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to touch seed data with NODE_ENV=production. Use Admin → Test data on the website instead.");
    process.exit(1);
  }
}
