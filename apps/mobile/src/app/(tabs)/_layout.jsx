// apps/mobile/src/app/(tabs)/_layout.jsx
import { Redirect, Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors, fonts } from "../../lib/theme";
import { useRealtimeContext } from "../../lib/realtime";
import { useColors } from "../../lib/themeMode";

const icon = (name) => ({ color, focused }) => <Ionicons name={focused ? name : `${name}-outline`} size={25} color={color} />;

export default function TabsLayout() {
  const t = useT();
  const { ready, me } = useAuth();
  const likes = useRealtimeContext()?.likes ?? 0;
  const c = useColors();
  if (ready && !me) return <Redirect href="/welcome" />;
  if (me?.emailVerified === false) return <Redirect href="/confirm-email" />; // confirm the email first

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.rose,
        tabBarInactiveTintColor: c.muted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, height: 88, paddingTop: 8 },
        sceneStyle: { backgroundColor: c.canvas },
      }}
    >
      <Tabs.Screen name="discover" options={{ title: t("nav.discover"), tabBarIcon: icon("heart") }} />
      <Tabs.Screen
        name="likes"
        options={{
          title: t("nav.likes"),
          tabBarIcon: icon("star"),
          tabBarBadge: likes ? (likes > 99 ? "99+" : likes) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.rose, fontFamily: fonts.semibold, fontSize: 11 },
        }}
      />
      <Tabs.Screen name="matches" options={{ title: t("nav.matches"), tabBarIcon: icon("chatbubbles") }} />
      <Tabs.Screen name="profile" options={{ title: t("nav.profile"), tabBarIcon: icon("person") }} />
    </Tabs>
  );
}
