// apps/api/src/lib/photoCheck.js
// Automatic check of every new profile photo (Sightengine, sightengine.com), before others can see it:
//   ok        shown as usual
//   review    likely fine but borderline (very suggestive), or the check failed: hidden until a moderator decides
//   rejected  nudity or gore: hidden, and the owner is asked to choose another; a moderator confirms
// Without SIGHTENGINE_API_USER / SIGHTENGINE_API_SECRET every photo is ok (no checks), as before.
import { env } from "../config/env.js";

export const CHECK_URL = "https://api.sightengine.com/1.0/check.json";
export const MODELS = "nudity-2.1,gore-2.0";
export const HIDDEN = ["review", "rejected"];

// Scores are 0–1. Explicit = sexual activity, sexual display or erotica (bare breasts, buttocks, genitals).
export const LIMITS = { explicit: 0.5, gore: 0.6, unsure: 0.25, suggestive: 0.85 };

/**
 * MongoDB filter: people with at least one photo that others may see. Older (seed) data stores photos as plain URL
 * strings, which $elemMatch on a field never matches, so those count too: they were never held by a check.
 * It uses $or, so don't spread it into a filter that has its own $or (wrap both in $and instead).
 */
export const HAS_VISIBLE_PHOTO = { $or: [{ photos: { $elemMatch: { status: { $nin: HIDDEN } } } }, { photos: { $type: "string" } }] };

export const photoChecksConfigured = (config = env.sightengine) => Boolean(config.apiUser && config.apiSecret);

/** Turns Sightengine's answer into ok / review / rejected, with the reason and the scores that decided it. */
export function decidePhoto(result) {
  const n = result?.nudity ?? {};
  const num = (v) => (typeof v === "number" ? v : 0);
  const scores = {
    explicit: Math.max(num(n.sexual_activity), num(n.sexual_display), num(n.erotica)),
    suggestive: num(n.very_suggestive),
    gore: num(result?.gore?.prob),
  };
  if (scores.explicit >= LIMITS.explicit) return { status: "rejected", reason: "nudity", scores };
  if (scores.gore >= LIMITS.gore) return { status: "rejected", reason: "gore", scores };
  if (scores.explicit >= LIMITS.unsure || scores.suggestive >= LIMITS.suggestive) return { status: "review", reason: "suggestive", scores };
  return { status: "ok", reason: null, scores };
}

/**
 * Chat photos aren't blocked (adults may send each other what they like), but a photo that may contain nudity or
 * gore is shown blurred to the other person, with "Tap to view" and a way to report it. A failed check doesn't blur.
 */
export async function isSensitive(url, options) {
  const check = await checkPhoto(url, options);
  return check.status !== "ok" && check.reason !== "checkFailed";
}

/** Checks one photo by its URL. A failed check (network, quota) holds the photo for a moderator instead of showing it. */
export async function checkPhoto(url, { config = env.sightengine, fetchImpl = fetch, log = console } = {}) {
  if (!photoChecksConfigured(config)) return { status: "ok", reason: null, scores: null };
  try {
    const body = new URLSearchParams({ url, models: MODELS, api_user: config.apiUser, api_secret: config.apiSecret });
    const res = await fetchImpl(CHECK_URL, { method: "POST", body, signal: AbortSignal.timeout(15_000) });
    const result = await res.json();
    if (result?.status !== "success") throw new Error(result?.error?.message ?? `HTTP ${res.status}`);
    return decidePhoto(result);
  } catch (err) {
    log.warn?.(`Photo check failed, holding the photo for review: ${err.message}`);
    return { status: "review", reason: "checkFailed", scores: null };
  }
}
