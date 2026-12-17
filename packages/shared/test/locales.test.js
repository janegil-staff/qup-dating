// packages/shared/test/locales.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { LANGUAGES, pickLocale, matchLocale } from "../src/languages.js";

const dir = new URL("../locales/", import.meta.url);
const load = (code) => JSON.parse(readFileSync(new URL(`${code}.json`, dir), "utf8"));
const flatten = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) => (typeof v === "object" ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]));
const placeholders = (s) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

const en = Object.fromEntries(flatten(load("en")));

test("there is one locale file per language, and 35 languages", () => {
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.replace(".json", "")).sort();
  assert.deepEqual(files, LANGUAGES.map((l) => l.code).sort());
  assert.equal(LANGUAGES.length, 35);
});

for (const { code } of LANGUAGES) {
  test(`${code}: same keys as English, nothing empty, placeholders kept`, () => {
    const entries = Object.fromEntries(flatten(load(code)));
    assert.deepEqual(Object.keys(entries).sort(), Object.keys(en).sort());
    for (const [key, text] of Object.entries(entries)) {
      assert.ok(String(text).trim(), `${code}.${key} is empty`);
      assert.deepEqual(placeholders(text), placeholders(en[key]), `${code}.${key} placeholders`);
    }
  });
}

test("browser and device language tags map to our languages", () => {
  assert.equal(matchLocale("nb-NO"), "nb");
  assert.equal(matchLocale("no"), "nb");
  assert.equal(matchLocale("zh-Hans-CN"), "zh");
  assert.equal(matchLocale("iw"), "he");
  assert.equal(matchLocale("xx"), null);
  assert.equal(pickLocale("xx;q=1, de-DE;q=0.8, en;q=0.5"), "de");
  assert.equal(pickLocale(""), "en");
});

test("withSlots splits the sign-up sentence around its two links, in every language", async () => {
  const { createTranslator, withSlots } = await import("../src/i18n-core.js");
  const en = load("en");
  const parts = withSlots(createTranslator(en, en), "legal.agree", ["terms", "privacy"]);
  assert.deepEqual(parts, ["By creating an account, you agree to the ", { slot: "terms" }, " and the ", { slot: "privacy" }, "."]);
  for (const { code } of LANGUAGES) {
    const p = withSlots(createTranslator(load(code), en), "legal.agree", ["terms", "privacy"]);
    assert.deepEqual(p.filter((x) => typeof x !== "string").map((x) => x.slot).sort(), ["privacy", "terms"], code);
    assert.ok(p.every((x) => typeof x !== "string" || !x.includes("\u0000")), code);
  }
});
