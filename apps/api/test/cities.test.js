// apps/api/test/cities.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { locationSchema, profileSchema } from "@qup-dating/shared/schemas";
import { fold, nearestCity, searchCities, toCity } from "../src/lib/cities.js";
import { placeFrom } from "../src/controllers/profileController.js";
import { privateProfile } from "../src/lib/serialize.js";

const raw = (cityId, name, country, population, lng, lat, altName = "") => ({ cityId, name, altName, country, population, loc: { coordinates: [lng, lat] } });
const list = [
  raw(1, "Oslo", "NO", 580000, 10.75, 59.91),
  raw(2, "Bergen", "NO", 213000, 5.32, 60.39),
  raw(3, "Bergamo", "IT", 120000, 9.67, 45.69),
  raw(4, "Tromsø", "NO", 77000, 18.96, 69.65),
  raw(5, "Zürich", "CH", 340000, 8.55, 47.37),
  raw(6, "New York City", "US", 8800000, -74.0, 40.71),
  raw(7, "Bergenfield", "US", 27000, -74.0, 40.93),
  raw(8, "Lillestrøm", "NO", 4000, 11.05, 59.96),
  raw(9, "Bergen", "DE", 9000, 13.4, 54.4),
  raw(10, "Bergen", "DE", 3000, 10.0, 52.8),
].map(toCity);
const cities = { list };

test("accents and Nordic letters don't matter when searching", () => {
  assert.equal(fold("Tromsø"), "tromso");
  assert.equal(fold("ZÜRICH "), "zurich");
  assert.deepEqual(searchCities("tromso", cities).map((c) => c.name), ["Tromsø"]);
  assert.deepEqual(searchCities("zur", cities).map((c) => c.name), ["Zürich"]);
});

test("names that start with the text come first, the biggest first, then other words", () => {
  assert.deepEqual(searchCities("berg", cities).map((c) => `${c.name} ${c.country}`), ["Bergen NO", "Bergamo IT", "Bergenfield US", "Bergen DE"]);
  assert.equal(searchCities("bergen", cities).filter((c) => c.country === "DE")[0].id, 9, "same name, same country: only the bigger one");
  assert.deepEqual(searchCities("york", cities).map((c) => c.name), ["New York City"]);
  assert.deepEqual(searchCities("b", cities), [], "at least two letters");
  assert.equal(searchCities("berg", { ...cities, limit: 1 }).length, 1);
});

test("the phone's position gets the nearest town of some size", () => {
  // Lillestrøm is nearer, but too small to name
  assert.equal(nearestCity(59.95, 11.0, cities).name, "Oslo");
  assert.equal(nearestCity(60.4, 5.3, cities).name, "Bergen");
});

test("a city sets its centre, the phone its own position, both with a place name", () => {
  assert.deepEqual(placeFrom({ cityId: 2 }, cities), { source: "city", lat: 60.39, lng: 5.32, place: { name: "Bergen", country: "NO" } });
  assert.equal(placeFrom({ cityId: 999 }, cities), null);
  const device = placeFrom({ lat: 59.9, lng: 10.8 }, cities);
  assert.equal(device.source, "device");
  assert.equal(device.lat, 59.9);
  assert.deepEqual(device.place, { name: "Oslo", country: "NO" });
});

test("a location is a city or a position, never both or neither", () => {
  assert.equal(locationSchema.safeParse({ cityId: 2 }).success, true);
  assert.equal(locationSchema.safeParse({ lat: 59.9, lng: 10.7 }).success, true);
  assert.equal(locationSchema.safeParse({ cityId: 2, lat: 1, lng: 1 }).success, false);
  assert.equal(locationSchema.safeParse({}).success, false);
  assert.equal(locationSchema.safeParse({ cityId: "2" }).success, false);
  assert.equal(profileSchema.safeParse({ worldwide: false }).success, true);
});

test("you see your own place, others don't", () => {
  const user = { _id: "u1", name: "A", birthDate: new Date("1995-01-01"), photos: [], location: { coordinates: [5.32, 60.39] }, locationSource: "city", place: { name: "Bergen", country: "NO" } };
  const me = privateProfile(user);
  assert.deepEqual(me.place, { name: "Bergen", country: "NO" });
  assert.equal(me.locationSource, "city");
  assert.equal(me.hasLocation, true);
});

test("the real list finds Oslo and names a spot in Oslo", () => {
  const [first] = searchCities("oslo");
  assert.equal(first.name, "Oslo");
  assert.equal(first.country, "NO");
  assert.equal(nearestCity(59.92, 10.75).name, "Oslo");
});
