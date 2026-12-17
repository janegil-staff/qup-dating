// packages/shared/src/dates.js
// Date of birth: the range people can pick, the wheels' contents, and the date in the reader's language.
// Plain numbers in, "YYYY-MM-DD" out, so the website and the app pick dates the same way.
import { MIN_AGE } from "./schemas.js";

export const MAX_AGE = 100;
const pad = (n) => String(n).padStart(2, "0");

export const toIso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export function fromIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** The oldest and youngest birth dates allowed today: { min, max } as { y, m, d }. max = exactly 18 today. */
export function birthDateLimits(today = new Date()) {
  const y = today.getFullYear();
  const m = today.getMonth() + 1;
  const d = Math.min(today.getDate(), daysInMonth(y - MIN_AGE, m)); // 29 February
  return { min: { y: y - MAX_AGE, m: 1, d: 1 }, max: { y: y - MIN_AGE, m, d } };
}

/** What the three wheels show for a chosen year and month: years oldest first, and only allowed months/days. */
export function wheelOptions(y, m, today = new Date()) {
  const { min, max } = birthDateLimits(today);
  const years = Array.from({ length: max.y - min.y + 1 }, (_, i) => min.y + i);
  const lastMonth = y >= max.y ? max.m : 12;
  const months = Array.from({ length: lastMonth }, (_, i) => i + 1);
  const lastDay = y >= max.y && m >= max.m ? max.d : daysInMonth(y, Math.min(m, lastMonth));
  const days = Array.from({ length: lastDay }, (_, i) => i + 1);
  return { years, months, days };
}

/** Keeps a date inside the allowed range and the month's length (31 → 30 in April, 29 → 28 in 2001). */
export function clampBirthDate({ y, m, d }, today = new Date()) {
  const { min, max } = birthDateLimits(today);
  const year = Math.min(Math.max(y, min.y), max.y);
  const { months } = wheelOptions(year, 1, today);
  const month = Math.min(Math.max(m, 1), months.length);
  const { days } = wheelOptions(year, month, today);
  return { y: year, m: month, d: Math.min(Math.max(d, 1), days.length) };
}

/** Where the wheels start when nothing is chosen yet: 25 years ago today. */
export function startDate(today = new Date()) {
  return clampBirthDate({ y: today.getFullYear() - 25, m: today.getMonth() + 1, d: today.getDate() }, today);
}

/** Month names in the reader's language ("januar" …), or 1–12 where the device has no such data. */
export function monthNames(locale) {
  try {
    const f = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });
    return Array.from({ length: 12 }, (_, i) => {
      const name = f.format(new Date(Date.UTC(2000, i, 15)));
      return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
    });
  } catch {
    return Array.from({ length: 12 }, (_, i) => String(i + 1));
  }
}

/** The wheels in the reader's order: ["d", "m", "y"] in Norway, ["m", "d", "y"] in the US, ["y", "m", "d"] in Japan. */
export function dateOrder(locale) {
  try {
    const order = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })
      .formatToParts(new Date(Date.UTC(2000, 10, 22)))
      .map((p) => ({ day: "d", month: "m", year: "y" })[p.type])
      .filter(Boolean);
    return order.length === 3 ? order : ["d", "m", "y"];
  } catch {
    return ["d", "m", "y"];
  }
}

/** "14. mars 1983" in the reader's language; the plain date where the device can't. */
export function formatBirthDate(iso, locale) {
  const p = fromIso(iso);
  if (!p) return "";
  try {
    return new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(p.y, p.m - 1, p.d)));
  } catch {
    return iso;
  }
}
