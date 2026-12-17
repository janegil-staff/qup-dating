// apps/web/src/lib/locale.js
// Server only: the visitor's language from the "lang" cookie, else the browser's Accept-Language.
import { cookies, headers } from "next/headers";
import { LOCALE_CODES, directionOf, pickLocale } from "@qup-dating/shared/languages";

export const LANG_COOKIE = "lang";

export async function getLocale() {
  const saved = (await cookies()).get(LANG_COOKIE)?.value;
  const locale = LOCALE_CODES.includes(saved) ? saved : pickLocale((await headers()).get("accept-language"));
  return { locale, dir: directionOf(locale) };
}
