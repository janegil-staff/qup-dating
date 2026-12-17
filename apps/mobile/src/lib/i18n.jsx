// apps/mobile/src/lib/i18n.jsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { I18nManager, Platform } from "react-native";
import { getLocales } from "expo-localization";
import { MESSAGES } from "@qup-dating/shared/messages";
import { createT } from "@qup-dating/shared/i18n";
import { LOCALE_CODES, directionOf, pickLocale } from "@qup-dating/shared/languages";
import { storage } from "./storage";

const LANG_KEY = "lang";
const I18nContext = createContext(null);

const deviceLocale = () => pickLocale(getLocales().map((l) => l.languageTag));

// Arabic, Hebrew and Persian flip the layout. On iOS/Android that applies after the app restarts.
function applyDirection(code) {
  const rtl = directionOf(code) === "rtl";
  if (Platform.OS !== "web" && I18nManager.isRTL !== rtl) {
    I18nManager.allowRTL(rtl);
    I18nManager.forceRTL(rtl);
  }
}

export function I18nProvider({ children }) {
  const [locale, setLocaleState] = useState(deviceLocale);

  useEffect(() => {
    storage.get(LANG_KEY).then((saved) => {
      if (LOCALE_CODES.includes(saved)) setLocaleState(saved);
    });
  }, []);

  const setLocale = useCallback(async (code) => {
    setLocaleState(code);
    applyDirection(code);
    await storage.set(LANG_KEY, code);
  }, []);

  const value = useMemo(
    () => ({ locale, dir: directionOf(locale), setLocale, t: createT(MESSAGES[locale]) }),
    [locale, setLocale]
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
export const useT = () => useContext(I18nContext).t;
