// apps/api/src/controllers/cityController.js
import { cityView, searchCities } from "../lib/cities.js";

// GET /api/cities?q=berg — cities for "where are you?"
export function search(req, res) {
  const q = typeof req.query.q === "string" ? req.query.q.slice(0, 60) : "";
  res.json({ cities: searchCities(q).map(cityView) });
}
