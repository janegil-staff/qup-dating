// apps/api/src/lib/i18n.js
// Translations on the server, for push notifications in each recipient's own language.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createTranslator } from "@qup-dating/shared/i18n-core";
import { DEFAULT_LOCALE, LOCALE_CODES } from "@qup-dating/shared/languages";

const require = createRequire(import.meta.url);
const cache = new Map();

function messages(locale) {
  const code = LOCALE_CODES.includes(locale) ? locale : DEFAULT_LOCALE;
  if (!cache.has(code)) cache.set(code, JSON.parse(readFileSync(require.resolve(`@qup-dating/shared/locales/${code}.json`), "utf8")));
  return cache.get(code);
}

/** t for one locale: tFor("nb")("swipe.itsAMatch") */
export const tFor = (locale) => createTranslator(messages(locale), messages(DEFAULT_LOCALE));
