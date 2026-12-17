// packages/shared/src/i18n.js
// Tiny translator: t("profile.maxDistance", { km: 50 }). Falls back to English, then to the key.
// Takes the messages as an argument, so web pages only ship the active language.
import en from "../locales/en.json";
import { createTranslator, errorKey, withSlots } from "./i18n-core.js";

export const createT = (messages) => createTranslator(messages, en);
export { errorKey, withSlots };
