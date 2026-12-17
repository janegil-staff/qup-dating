// packages/shared/src/i18n.js
// Tiny translator: t("profile.maxDistance", { km: 50 }). Falls back to English, then to the key.
// Takes the messages as an argument, so web pages only ship the active language.
import en from "../locales/en.json";

const lookup = (messages, key) => key.split(".").reduce((o, part) => (o == null ? undefined : o[part]), messages);

export function createT(messages) {
  return function t(key, vars) {
    let text = lookup(messages, key) ?? lookup(en, key) ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{{${k}}}`, String(v));
    return text;
  };
}

/** Turns an API error ({ error: "errors.wrongLogin" }) or any thrown value into a translation key. */
export function errorKey(err) {
  const key = err?.code ?? err?.message;
  return typeof key === "string" && key.startsWith("errors.") ? key : "errors.generic";
}
