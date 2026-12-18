// apps/mobile/src/app/_layout.jsx
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useFonts, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold } from "@expo-google-fonts/outfit";
import { I18nProvider } from "../lib/i18n";
import { AuthProvider } from "../lib/auth";
import { RealtimeProvider } from "../lib/realtime";
import { CallProvider } from "../components/call/CallProvider";
import { ThemeProvider, useColors } from "../lib/themeMode";
import { colors } from "../lib/theme";
import { withErrorReports } from "../lib/errorReports";

function RootLayout() {
  const [fontsLoaded] = useFonts({ Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.blush }} />;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <RealtimeProvider>
              <CallProvider>
                <Screens />
              </CallProvider>
            </RealtimeProvider>
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default withErrorReports(RootLayout);

function Screens() {
  const c = useColors();
  return (
    <>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="confirm-email" />
        <Stack.Screen name="delete-account" />
        <Stack.Screen name="account-password" />
        <Stack.Screen name="account-email" />
        <Stack.Screen name="picks" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        {/* No swipe back from the signed-in tabs to the welcome or sign-in screen underneath (Discover swipes right) */}
        <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
        <Stack.Screen name="chat/[id]" />
      </Stack>
    </>
  );
}
