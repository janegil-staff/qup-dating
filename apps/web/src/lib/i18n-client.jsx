// apps/web/src/lib/i18n-client.jsx
"use client";

import { createContext, useContext, useMemo } from "react";
import { createT } from "@qup-dating/shared/i18n";

const I18nContext = createContext(null);

// Only the active language's messages reach the browser
export function I18nProvider({ locale, dir, messages, children }) {
  const value = useMemo(() => ({ locale, dir, t: createT(messages) }), [locale, dir, messages]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
export const useT = () => useContext(I18nContext).t;
