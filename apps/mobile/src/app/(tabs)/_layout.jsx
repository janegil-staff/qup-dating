// apps/mobile/src/app/(tabs)/_layout.jsx
import { Redirect, Tabs } from "expo-router";
import { Text } from "react-native";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";

const icon = (glyph) => ({ color }) => <Text style={{ color, fontSize: 20 }}>{glyph}</Text>;

export default function TabsLayout() {
  const t = useT();
  const { ready, me } = useAuth();
  if (ready && !me) return <Redirect href="/sign-in" />;

  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.brand, headerTintColor: colors.text }}>
      <Tabs.Screen name="discover" options={{ title: t("nav.discover"), tabBarIcon: icon("♥") }} />
      <Tabs.Screen name="matches" options={{ title: t("nav.matches"), tabBarIcon: icon("💬") }} />
      <Tabs.Screen name="profile" options={{ title: t("nav.profile"), tabBarIcon: icon("☺") }} />
    </Tabs>
  );
}
