// packages/shared/test/dates.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageFrom } from "../src/schemas.js";
import { birthDateLimits, clampBirthDate, dateOrder, daysInMonth, formatBirthDate, fromIso, monthNames, startDate, toIso, wheelOptions } from "../src/dates.js";

const TODAY = new Date(2026, 11, 17); // 17 December 2026, local time

test("the youngest date is exactly 18 today, the oldest 100 years back", () => {
  const { min, max } = birthDateLimits(TODAY);
  assert.deepEqual(max, { y: 2008, m: 12, d: 17 });
  assert.equal(ageFrom(toIso(max.y, max.m, max.d), new Date(Date.UTC(2026, 11, 17))), 18);
  assert.deepEqual(min, { y: 1926, m: 1, d: 1 });
});

test("the wheels only offer allowed dates", () => {
  const all = wheelOptions(1990, 2, TODAY);
  assert.equal(all.years[0], 1926);
  assert.equal(all.years.at(-1), 2008);
  assert.equal(all.months.length, 12);
  assert.equal(all.days.length, 28);
  assert.equal(wheelOptions(1992, 2, TODAY).days.length, 29);
  assert.equal(wheelOptions(2008, 12, TODAY).days.length, 17); // turns 18 today at the latest
  assert.equal(wheelOptions(2008, 12, new Date(2026, 5, 10)).months.length, 6); // in June, only up to June
});

test("changing month or year keeps the date valid", () => {
  assert.deepEqual(clampBirthDate({ y: 1990, m: 4, d: 31 }, TODAY), { y: 1990, m: 4, d: 30 });
  assert.deepEqual(clampBirthDate({ y: 2001, m: 2, d: 29 }, TODAY), { y: 2001, m: 2, d: 28 });
  assert.deepEqual(clampBirthDate({ y: 2010, m: 12, d: 31 }, TODAY), { y: 2008, m: 12, d: 17 });
  assert.deepEqual(startDate(TODAY), { y: 2001, m: 12, d: 17 });
  assert.equal(daysInMonth(2024, 2), 29);
  assert.deepEqual(fromIso("1983-03-14"), { y: 1983, m: 3, d: 14 });
  assert.equal(fromIso("14.03.1983"), null);
});

test("month names, wheel order and the chosen date follow the reader's language", () => {
  assert.equal(monthNames("nb")[2], "Mars");
  assert.equal(monthNames("en")[0], "January");
  assert.deepEqual(dateOrder("nb"), ["d", "m", "y"]);
  assert.deepEqual(dateOrder("en-US"), ["m", "d", "y"]);
  assert.deepEqual(dateOrder("ja"), ["y", "m", "d"]);
  assert.equal(formatBirthDate("1983-03-14", "nb"), "14. mars 1983");
  assert.equal(formatBirthDate("1983-03-14", "en-GB"), "14 March 1983");
  assert.equal(formatBirthDate("", "nb"), "");
});
