// apps/api/src/controllers/realtimeController.js
import { signRealtimeToken } from "../lib/token.js";
import { User } from "../models/User.js";

// GET /api/realtime/token — short-lived token for the socket (the website's cookie can't reach it)
export function realtimeToken(req, res) {
  res.json({ token: signRealtimeToken(req.user._id) });
}

// POST /api/push-token — { token } from expo-notifications on this device
export async function addPushToken(req, res) {
  await User.updateOne({ _id: req.user._id }, { $addToSet: { pushTokens: req.body.token } });
  res.status(204).end();
}

// DELETE /api/push-token — { token }, e.g. when signing out on this device
export async function removePushToken(req, res) {
  await User.updateOne({ _id: req.user._id }, { $pull: { pushTokens: req.body.token } });
  res.status(204).end();
}
