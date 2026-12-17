// apps/api/src/controllers/gifController.js
import { env } from "../config/env.js";
import { klipyCustomerId, klipySearch } from "../lib/chatMedia.js";

// GET /api/gifs?q=&page= — GIF search for the chat (trending without q). { enabled: false } without a key.
export async function searchGifs(req, res) {
  if (!env.klipyApiKey) return res.json({ enabled: false, gifs: [], hasNext: false });
  if (req.query.probe) return res.json({ enabled: true }); // the apps ask once whether to show the GIF button
  const q = String(req.query.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Math.min(50, Number(req.query.page) || 1));
  try {
    const result = await klipySearch({ apiKey: env.klipyApiKey, q, page, locale: req.user.locale, customerId: klipyCustomerId(req.user._id, env.jwtSecret) });
    res.json({ enabled: true, ...result });
  } catch (err) {
    console.error("GIF search failed:", err.message);
    res.json({ enabled: true, gifs: [], hasNext: false, failed: true });
  }
}
