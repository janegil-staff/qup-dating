// apps/api/src/controllers/profileController.js
import { HttpError } from "../lib/HttpError.js";
import { privateProfile } from "../lib/serialize.js";
import { findCity, nearestCity } from "../lib/cities.js";

const hasLocation = (user) => Boolean(user.location?.coordinates?.length);

// PUT /api/profile — body is already validated by profileSchema (partial)
export async function updateProfile(req, res) {
  // "Near me" needs to know where you are
  if (req.body.worldwide === false && !hasLocation(req.user)) throw new HttpError(400, "errors.locationNeeded");
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ user: privateProfile(req.user) });
}

// Stored rounded to 2 decimals (about 1 km), so nobody can work out where someone lives from distances.
export const roundCoordinate = (x) => Math.round(x * 100) / 100;

/** Where someone is from { cityId } (the city's centre) or { lat, lng } (the phone, with the nearest town's name). */
export function placeFrom(body, cities) {
  if (body.cityId != null) {
    const city = findCity(body.cityId, cities);
    if (!city) return null;
    return { source: "city", lat: city.lat, lng: city.lng, place: { name: city.name, country: city.country } };
  }
  const near = nearestCity(body.lat, body.lng, cities);
  return { source: "device", lat: body.lat, lng: body.lng, place: near ? { name: near.name, country: near.country } : null };
}

// PUT /api/profile/location — { cityId } or { lat, lng }
export async function updateLocation(req, res) {
  const where = placeFrom(req.body);
  if (!where) throw new HttpError(400, "errors.generic");
  const coordinates = [roundCoordinate(where.lng), roundCoordinate(where.lat)];
  const same =
    req.user.locationSource === where.source && req.user.location?.coordinates?.[0] === coordinates[0] && req.user.location?.coordinates?.[1] === coordinates[1];
  if (!same) {
    req.user.location = { type: "Point", coordinates };
    req.user.locationSource = where.source;
    req.user.place = where.place;
  }
  req.user.lastActiveAt = new Date();
  await req.user.save();
  res.json({ user: privateProfile(req.user) });
}
