// packages/shared/src/languages.js
// The 35 languages Qup Dating ships with. `dir` is the text direction.
// Safe to import anywhere (API, web server, web client, mobile): no JSON, no React.

export const LANGUAGES = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "nb", name: "Norsk bokmål", dir: "ltr" },
  { code: "sv", name: "Svenska", dir: "ltr" },
  { code: "da", name: "Dansk", dir: "ltr" },
  { code: "fi", name: "Suomi", dir: "ltr" },
  { code: "de", name: "Deutsch", dir: "ltr" },
  { code: "nl", name: "Nederlands", dir: "ltr" },
  { code: "fr", name: "Français", dir: "ltr" },
  { code: "es", name: "Español", dir: "ltr" },
  { code: "pt", name: "Português", dir: "ltr" },
  { code: "it", name: "Italiano", dir: "ltr" },
  { code: "pl", name: "Polski", dir: "ltr" },
  { code: "cs", name: "Čeština", dir: "ltr" },
  { code: "sk", name: "Slovenčina", dir: "ltr" },
  { code: "hu", name: "Magyar", dir: "ltr" },
  { code: "ro", name: "Română", dir: "ltr" },
  { code: "bg", name: "Български", dir: "ltr" },
  { code: "el", name: "Ελληνικά", dir: "ltr" },
  { code: "tr", name: "Türkçe", dir: "ltr" },
  { code: "ru", name: "Русский", dir: "ltr" },
  { code: "uk", name: "Українська", dir: "ltr" },
  { code: "hr", name: "Hrvatski", dir: "ltr" },
  { code: "lt", name: "Lietuvių", dir: "ltr" },
  { code: "lv", name: "Latviešu", dir: "ltr" },
  { code: "et", name: "Eesti", dir: "ltr" },
  { code: "ar", name: "العربية", dir: "rtl" },
  { code: "he", name: "עברית", dir: "rtl" },
  { code: "fa", name: "فارسی", dir: "rtl" },
  { code: "hi", name: "हिन्दी", dir: "ltr" },
  { code: "ja", name: "日本語", dir: "ltr" },
  { code: "ko", name: "한국어", dir: "ltr" },
  { code: "zh", name: "中文（简体）", dir: "ltr" },
  { code: "vi", name: "Tiếng Việt", dir: "ltr" },
  { code: "id", name: "Bahasa Indonesia", dir: "ltr" },
  { code: "th", name: "ไทย", dir: "ltr" },
];

export const DEFAULT_LOCALE = "en";
export const LOCALE_CODES = LANGUAGES.map((l) => l.code);

// Old or alternative codes the OS or browser may send
const ALIASES = { no: "nb", nn: "nb", iw: "he", in: "id", pt_br: "pt", "pt-br": "pt" };

/** "nb-NO", "no", "zh-Hans-CN", "iw" … → one of LOCALE_CODES, or null. */
export function matchLocale(tag) {
  if (!tag) return null;
  const lower = String(tag).trim().toLowerCase().replace("_", "-");
  if (ALIASES[lower]) return ALIASES[lower];
  const base = lower.split("-")[0];
  if (ALIASES[base]) return ALIASES[base];
  return LOCALE_CODES.includes(base) ? base : null;
}

/** Picks the best language from an Accept-Language header or a list of tags. */
export function pickLocale(tags) {
  const list = Array.isArray(tags)
    ? tags
    : String(tags ?? "")
        .split(",")
        .map((part) => {
          const [tag, q] = part.trim().split(";q=");
          return { tag, q: q ? Number(q) : 1 };
        })
        .sort((a, b) => b.q - a.q)
        .map((x) => x.tag);
  for (const tag of list) {
    const code = matchLocale(tag);
    if (code) return code;
  }
  return DEFAULT_LOCALE;
}

export const directionOf = (code) => LANGUAGES.find((l) => l.code === code)?.dir ?? "ltr";
