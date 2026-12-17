// apps/api/src/controllers/profileController.js
import { privateProfile } from "../lib/serialize.js";

// PUT /api/profile — body is already validated by profileSchema (partial)
export async function updateProfile(req, res) {
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ user: privateProfile(req.user) });
}

// PUT /api/profile/location — { lat, lng }
export async function updateLocation(req, res) {
  const { lat, lng } = req.body;
  req.user.location = { type: "Point", coordinates: [lng, lat] };
  req.user.lastActiveAt = new Date();
  await req.user.save();
  res.json({ user: privateProfile(req.user) });
}
