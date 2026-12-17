// apps/mobile/app.config.js
// app.json plus what depends on settings: Google sign-in needs its iOS URL scheme (the "reversed client ID"
// from Google Cloud, com.googleusercontent.apps.<id>) built into the app, or Google can't send people back to
// it ("Your app is missing support for the following URL schemes"). Taken from EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
// or else from eas.json, so a local `expo run:ios` gets it even when .env doesn't have it. (Client IDs aren't
// secret: they are inside every copy of the app.)
const fs = require("node:fs");
const path = require("node:path");

function iosClientIdFromEas() {
  try {
    const eas = JSON.parse(fs.readFileSync(path.join(__dirname, "eas.json"), "utf8"));
    return Object.values(eas.build ?? {})
      .map((profile) => profile.env?.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID)
      .find(Boolean);
  } catch {
    return undefined;
  }
}

const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || iosClientIdFromEas();
const iosUrlScheme =
  process.env.GOOGLE_IOS_URL_SCHEME ?? (iosClientId ? `com.googleusercontent.apps.${iosClientId.replace(".apps.googleusercontent.com", "")}` : "");

module.exports = ({ config }) => ({
  ...config,
  plugins: [...(config.plugins ?? []), ...(iosUrlScheme ? [["@react-native-google-signin/google-signin", { iosUrlScheme }]] : [])],
});
