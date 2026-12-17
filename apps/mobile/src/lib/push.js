// apps/mobile/src/lib/push.js
// Push notifications (new matches, messages) through Expo. Needs a development or store build:
// Expo Go and simulators without push support are skipped quietly.
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { colors } from "./theme";

// Show notifications as banners even while the app is open (the API only pushes when you're offline)
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let current = null;

/** Asks for permission once and registers this device with the API. Returns the token or null. */
export async function registerForPush(api) {
  try {
    if (Platform.OS === "web") return null;
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Qup Dating",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: colors.rose,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return null;

    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    if (!projectId) return null; // run `npx eas-cli@latest init` once to get a project id
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await api.addPushToken(token);
    current = token;
    return token;
  } catch (err) {
    console.log("Push notifications not available here:", err?.message);
    return null;
  }
}

/** Stop pushes to this device, e.g. when signing out. */
export async function unregisterPush(api) {
  if (!current) return;
  await api.removePushToken(current).catch(() => {});
  current = null;
}
