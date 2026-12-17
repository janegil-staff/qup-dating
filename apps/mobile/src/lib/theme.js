// apps/mobile/src/lib/theme.js
// Same palette as the website's landing page
export const colors = {
  rose: "#ec1c5c",
  roseLight: "#ff4f86",
  roseDark: "#c9124a",
  plum: "#2d0a24",
  blush: "#fdf0f3",
  petal: "#fbd5df",
  white: "#ffffff",
  text: "#2d0a24",
  muted: "#7a6573",
  border: "#f1dde4",
  danger: "#dc2626",
  night: "#17050f", // Discover's dark stage
  like: "#34d399",
  superLike: "#0ea5e9",
  undo: "#f59e0b",
  // older names used around the app
  brand: "#ec1c5c",
  brandDark: "#c9124a",
  brandSoft: "#fdf0f3",
};

export const gradients = {
  rose: ["#ff4f86", "#ec1c5c"],
  photoFade: ["rgba(45,10,36,0)", "rgba(45,10,36,0.55)", "rgba(45,10,36,0.95)"],
  cardFade: ["rgba(0,0,0,0)", "rgba(0,0,0,0.7)"],
  cardInfo: ["rgba(0,0,0,0)", "rgba(0,0,0,0.45)", "rgba(0,0,0,0.88)"],
  stage: ["#3a0a22", "#17050f", "#17050f"],
};

// Outfit covers Latin; iOS and Android fall back to the system font for other scripts
export const fonts = {
  regular: "Outfit_400Regular",
  medium: "Outfit_500Medium",
  semibold: "Outfit_600SemiBold",
  bold: "Outfit_700Bold",
};

export const shadow = {
  shadowColor: "#2d0a24",
  shadowOpacity: 0.18,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 6,
};
