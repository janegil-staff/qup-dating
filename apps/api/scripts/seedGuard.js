// apps/api/scripts/seedGuard.js
// Seed scripts only run against development databases.
export function refuseInProduction() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to touch seed data with NODE_ENV=production.");
    process.exit(1);
  }
}

export const REAL_USERS_LIMIT = 25;

/**
 * Seed profiles are invented people, so they must never land in the live database. Also when this runs on a laptop
 * whose .env points at production (NODE_ENV isn't set there): refuse when the database already has more than a
 * few real accounts. SEED_FORCE=1 overrides it, for a big development database.
 */
export async function refuseWithRealUsers(User, { limit = REAL_USERS_LIMIT, force = process.env.SEED_FORCE === "1" } = {}) {
  if (force) return;
  const real = await User.countDocuments({ seed: { $ne: true } });
  if (real > limit) {
    throw new Error(`This database has ${real} real accounts, so it looks like production. Seed data is test data only. (SEED_FORCE=1 to override on a development database.)`);
  }
}
