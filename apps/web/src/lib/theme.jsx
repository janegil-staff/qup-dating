// apps/web/src/lib/theme.jsx
"use client";

import { createContext, useContext, useEffect, useState } from "react";

// Dark by default. "system" follows the computer's setting; the choice is remembered in this browser.
const KEY = "qd-theme";
export const DEFAULT_THEME = "dark";
const ThemeContext = createContext({ mode: DEFAULT_THEME, resolved: "dark", setMode: () => {} });

export function ThemeProvider({ children, className = "" }) {
  const [mode, setModeState] = useState(DEFAULT_THEME);
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark" || saved === "system") setModeState(saved);
    } catch {}
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(media.matches);
    const onChange = (e) => setSystemDark(e.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const setMode = (next) => {
    setModeState(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
  };

  const resolved = mode === "system" ? (systemDark ? "dark" : "light") : mode;

  return (
    <ThemeContext.Provider value={{ mode, resolved, setMode }}>
      <div data-theme={resolved} className={`app-theme min-h-dvh bg-canvas text-ink ${className}`}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
