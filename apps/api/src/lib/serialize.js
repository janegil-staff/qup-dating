// apps/api/src/lib/serialize.js
import { ageFrom } from "@qup-dating/shared/schemas";
import { verificationView } from "./verification.js";

/** What other people may see about a user. */
export function publicProfile(user, distanceMeters) {
  return {
    id: String(user._id),
    name: user.name,
    age: ageFrom(user.birthDate.toISOString().slice(0, 10)),
    bio: user.bio ?? "",
    gender: user.gender ?? null,
    photos: (user.photos ?? []).map((p) => (typeof p === "string" ? p : p.url)),
    distanceKm: distanceMeters == null ? null : Math.max(1, Math.round(distanceMeters / 1000)),
    prompts: (user.prompts ?? []).map(({ key, answer }) => ({ key, answer })),
    interests: [...(user.interests ?? [])],
    heightCm: user.heightCm ?? null,
    job: user.job ?? "",
    goal: user.goal ?? null,
    languages: [...(user.languages ?? [])],
    lastActiveAt: user.showActive === false ? null : (user.lastActiveAt ?? null), // hidden when they turned it off
    verified: user.verification?.status === "approved",
    emailConfirmed: user.emailVerified !== false, // optional: shown as a badge in the full profile
  };
}

/** Everything the signed-in user may see about themselves. */
export function privateProfile(user) {
  return {
    ...publicProfile(user),
    email: user.email,
    birthDate: user.birthDate.toISOString().slice(0, 10),
    interestedIn: user.interestedIn,
    ageMin: user.ageMin,
    ageMax: user.ageMax,
    maxDistanceKm: user.maxDistanceKm,
    worldwide: Boolean(user.worldwide),
    locale: user.locale,
    hasLocation: Boolean(user.location?.coordinates?.length),
    locationSource: user.locationSource ?? null,
    place: user.place ? { name: user.place.name, country: user.place.country } : null,
    isAdmin: user.role === "admin",
    hasPassword: user.passwordSet !== false,
    emailVerified: user.emailVerified !== false,
    paused: Boolean(user.paused),
    showActive: user.showActive !== false,
    allowCalls: user.allowCalls !== false,
    onboarded: user.onboarded !== false,
    notify: { messages: user.notify?.messages !== false, matches: user.notify?.matches !== false, likes: user.notify?.likes !== false },
    verification: verificationView(user.verification),
  };
}
