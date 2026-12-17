// apps/api/src/lib/cities.js
// World cities for "where are you?": 135,000 places with at least 1,000 people, from GeoNames (geonames.org,
// CC BY 4.0) through the all-the-cities package. Loaded the first time it's needed (about 40 MB of memory).
// Every function takes the list as an option, so it can be tested with a few cities.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let all = null;

/** Lower case without accents, so "tromso" finds Tromsø and "zurich" finds Zürich. */
export const fold = (s = "") =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/ß/g, "ss")
    .replace(/[łŀ]/g, "l")
    .replace(/đ/g, "d")
    .replace(/ı/g, "i")
    .trim();

export const toCity = (c) => ({
  id: c.cityId,
  name: c.name,
  country: c.country,
  population: c.population,
  lng: c.loc.coordinates[0],
  lat: c.loc.coordinates[1],
  keys: [...new Set([fold(c.name), fold(c.altName)].filter(Boolean))],
});

export function allCities() {
  all ??= require("all-the-cities").map(toCity);
  return all;
}

/** Up to `limit` cities for what someone typed: names that start with it first, then any word in the name. */
export function searchCities(query, { limit = 8, list = allCities() } = {}) {
  const q = fold(query).replace(/\s+/g, " ");
  if (q.length < 2) return [];
  const starts = [];
  const words = [];
  for (const c of list) {
    if (c.keys.some((k) => k.startsWith(q))) starts.push(c);
    else if (c.keys.some((k) => k.includes(` ${q}`) || k.includes(`-${q}`))) words.push(c);
  }
  const byPopulation = (a, b) => b.population - a.population;
  // Two towns with the same name in one country would look identical in the list: keep the bigger one
  const seen = new Set();
  const unique = [...starts.sort(byPopulation), ...words.sort(byPopulation)].filter((c) => {
    const key = `${fold(c.name)}|${c.country}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.slice(0, limit);
}

export const findCity = (id, { list = allCities() } = {}) => list.find((c) => c.id === id) ?? null;

/** The nearest town of some size, to show "Oslo" for a phone's location. */
export function nearestCity(lat, lng, { list = allCities(), minPopulation = 5000 } = {}) {
  const cosLat = Math.cos((lat * Math.PI) / 180);
  let best = null;
  let bestD = Infinity;
  for (const c of list) {
    if (c.population < minPopulation) continue;
    const dx = (c.lng - lng) * cosLat;
    const dy = c.lat - lat;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/** What the client gets for a city. */
export const cityView = (c) => ({ id: c.id, name: c.name, country: c.country });
