// apps/web/src/lib/theme.jsx
"use client";

import { createContext, useContext, useEffect, useState } from "react";

// "system" follows the computer's setting; the choice is remembered in this browser.
const KEY = "qd-theme";
const ThemeContext = createContext({ mode: "system", resolved: "light", setMode: () => {} });

export function ThemeProvider({ children, className = "" }) {
  const [mode, setModeState] = useState("system");
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark") setModeState(saved);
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
      if (next === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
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
