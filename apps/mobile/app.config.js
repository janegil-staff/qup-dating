// apps/mobile/app.config.js
// app.json plus what depends on settings: Google sign-in needs its iOS URL scheme (the "reversed client ID"
// from Google Cloud, com.googleusercontent.apps.<id>) built into the app. Without it, Google sign-in is left out.
const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME ?? (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ? `com.googleusercontent.apps.${process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID.replace(".apps.googleusercontent.com", "")}` : "");

module.exports = ({ config }) => ({
  ...config,
  plugins: [...(config.plugins ?? []), ...(iosUrlScheme ? [["@react-native-google-signin/google-signin", { iosUrlScheme }]] : [])],
});
