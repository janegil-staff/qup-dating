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
