// apps/api/scripts/seedGuard.js
// Seed scripts only run against development databases.
export function refuseInProduction() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to touch seed data with NODE_ENV=production.");
    process.exit(1);
  }
}
