// apps/mobile/src/lib/config.js
import Constants from "expo-constants";

// localhost, or an address on the home/office network (192.168.x.x, 10.x.x.x, 172.16–31.x.x)
const LOCAL = /\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(?=[:/]|$)/;

/**
 * In development, a local API address points at the computer that serves the app (Metro, from `expo start`).
 * On a phone "localhost" is the phone itself, and a LAN IP in .env goes stale when the network changes, so
 * use the address the app was loaded from instead. Real addresses (https://api.dating.qupda.com) are kept.
 */
export function onDevComputer(url, hostUri = Constants.expoConfig?.hostUri, dev = __DEV__) {
  const host = hostUri?.split(":")[0];
  if (!dev || !host || host === "localhost" || host === "127.0.0.1") return url;
  return url.replace(LOCAL, `//${host}`);
}

export const API_URL = onDevComputer((process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, ""));
// The website, for the terms of use and privacy policy (the stores need these reachable from the app)
export const WEB_URL = onDevComputer((process.env.EXPO_PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/$/, ""));

if (__DEV__) console.log(`[qup] API: ${API_URL}`); // shows in the expo start terminal
