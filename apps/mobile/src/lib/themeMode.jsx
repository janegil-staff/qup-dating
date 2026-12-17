// apps/mobile/src/lib/themeMode.jsx
// Light and dark theme, dark by default. "system" follows the phone; the choice is saved on the device.
//   const c = useColors();                  → the palette for the current theme
//   const styles = useStyles(makeStyles);   → makeStyles(c) made once per theme
import { createContext, useContext, useEffect, useState } from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { colors } from "./theme";
import { storage } from "./storage";

const KEY = "theme";
export const DEFAULT_THEME = "dark";

export const palettes = {
  light: { canvas: "#fdf0f3", surface: "#ffffff", surface2: "#f8f4f6", tint: "#fdf0f3", line: "#f1dde4", ink: "#2d0a24", inkSoft: "#4d3a46", muted: "#7a6573", errorBg: "#fdecec", errorInk: "#dc2626", glow: "#fbd5df" },
  dark: { canvas: "#120810", surface: "#1d1018", surface2: "#27161f", tint: "#2b1521", line: "#3b2430", ink: "#f7edf2", inkSoft: "#dcc8d2", muted: "#a58c9a", errorBg: "rgba(220,38,38,0.16)", errorInk: "#fca5a5", glow: "#330a21" },
};
const themes = {
  light: { ...colors, ...palettes.light, dark: false },
  dark: { ...colors, ...palettes.dark, dark: true },
};

const ThemeContext = createContext({ mode: DEFAULT_THEME, resolved: "dark", setMode: () => {} });

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState(DEFAULT_THEME);

  useEffect(() => {
    storage
      .get(KEY)
      .then((saved) => ["light", "dark", "system"].includes(saved) && setModeState(saved))
      .catch(() => {});
  }, []);

  const setMode = (next) => {
    setModeState(next);
    storage.set(KEY, next).catch(() => {});
  };

  const resolved = mode === "system" ? (system === "dark" ? "dark" : "light") : mode;
  return <ThemeContext.Provider value={{ mode, resolved, setMode }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
export const useColors = () => themes[useTheme().resolved];

// One StyleSheet per (makeStyles, theme), shared by every component that asks for it
const cache = new WeakMap();
export function useStyles(makeStyles) {
  const c = useColors();
  let perTheme = cache.get(makeStyles);
  if (!perTheme) cache.set(makeStyles, (perTheme = {}));
  return (perTheme[c.dark ? "dark" : "light"] ??= StyleSheet.create(makeStyles(c)));
}
