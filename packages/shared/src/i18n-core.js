// packages/shared/src/i18n-core.js
// The translator without any JSON import, so plain Node (the API) can use it too.
const lookup = (messages, key) => key.split(".").reduce((o, part) => (o == null ? undefined : o[part]), messages);

/** t("profile.maxDistance", { km: 50 }) — falls back to `fallback` (English), then to the key. */
export function createTranslator(messages, fallback = {}) {
  return function t(key, vars) {
    let text = lookup(messages, key) ?? lookup(fallback, key) ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{{${k}}}`, String(v));
    return text;
  };
}

/** Turns an API error ({ error: "errors.wrongLogin" }) or any thrown value into a translation key. */
export function errorKey(err) {
  const key = err?.code ?? err?.message;
  return typeof key === "string" && key.startsWith("errors.") ? key : "errors.generic";
}

/**
 * Splits a translated sentence around placeholders that should become links or other elements.
 *   withSlots(t, "legal.agree", ["terms", "privacy"])
 *   → ["By creating an account, you agree to the ", { slot: "terms" }, " and the ", { slot: "privacy" }, "."]
 * Works the same in React (web) and React Native; empty strings are dropped.
 */
export function withSlots(t, key, names, vars = {}) {
  const marks = Object.fromEntries(names.map((n) => [n, `\u0000${n}\u0000`]));
  return t(key, { ...vars, ...marks })
    .split(/\u0000(\w+)\u0000/)
    .map((part, i) => (i % 2 ? { slot: part } : part))
    .filter((part) => part !== "");
}
