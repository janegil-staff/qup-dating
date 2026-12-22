// apps/mobile/src/lib/socialSignIn.js
// Gets an ID token from Google or Apple; the API checks it. Both are native modules, so they only work in a
// development or store build of Qup Dating, not in Expo Go or the web build. The buttons only show when the
// native module is really there, and the modules are loaded only when used.
import { Platform, TurboModuleRegistry } from "react-native";
import { requireOptionalNativeModule } from "expo";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { storage } from "./storage";

// Expo Go signs in as Expo Go, not as com.qup.dating, so the API would refuse its tokens
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const hasGoogleModule = () => {
  try {
    return TurboModuleRegistry.get("RNGoogleSignin") != null;
  } catch {
    return false;
  }
};

export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";
export const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "";

/** Google is offered when its client IDs are set (iOS also needs its own). */
export const googleAvailable = () =>
  Platform.OS !== "web" && !inExpoGo && !!GOOGLE_WEB_CLIENT_ID && (Platform.OS !== "ios" || !!GOOGLE_IOS_CLIENT_ID) && hasGoogleModule();

/** Sign in with Apple: iPhone and iPad only. */
export async function appleAvailable() {
  if (Platform.OS !== "ios" || inExpoGo || !requireOptionalNativeModule("ExpoAppleAuthentication")) return false;
  try {
    return await require("expo-apple-authentication").isAvailableAsync();
  } catch {
    return false;
  }
}

/** { idToken } from Google, or null if the person cancelled. Throws if it failed. */
export async function googleToken() {
  const { GoogleSignin, isSuccessResponse } = require("@react-native-google-signin/google-signin");
  // webClientId makes Google put our server's client ID in the token's audience, the same on iOS and Android
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, iosClientId: GOOGLE_IOS_CLIENT_ID || undefined });
  if (Platform.OS === "android") await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response) || !response.data.idToken) return null;
  return { idToken: response.data.idToken };
}

// Apple only shares the name the first time, so keep it on the phone in case they don't finish signing up at once.
// (Secure storage keys allow letters, digits, ".", "-" and "_", which is all Apple's user IDs have.)
const appleNameKey = (user) => `apple-name-${user}`;
async function appleName(credential) {
  const name = credential.fullName?.givenName?.trim().slice(0, 50); // 50: the longest name the API takes
  try {
    if (name) await storage.set(appleNameKey(credential.user), name);
    else return (await storage.get(appleNameKey(credential.user))) ?? undefined;
  } catch {
    // no secure storage: carry on without
  }
  return name || undefined;
}

/** { idToken, name, authorizationCode } from Apple, or null if cancelled. */
export async function appleToken() {
  const Apple = require("expo-apple-authentication");
  try {
    const credential = await Apple.signInAsync({
      requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) return null;
    // The one-time code lets the API revoke Apple access when the account is deleted (App Store rule)
    return { idToken: credential.identityToken, name: await appleName(credential), authorizationCode: credential.authorizationCode ?? undefined };
  } catch (err) {
    if (err?.code === "ERR_REQUEST_CANCELED") return null;
    throw err;
  }
}

/** Signs out of Google too, so the next "Continue with Google" lets them pick an account. */
export async function signOutOfGoogle() {
  if (!googleAvailable()) return;
  try {
    await require("@react-native-google-signin/google-signin").GoogleSignin.signOut();
  } catch {
    // not signed in with Google
  }
}
