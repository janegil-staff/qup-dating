// apps/mobile/src/app/(tabs)/_layout.jsx
import { Redirect, Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  const realtime = useRealtimeContext();
  const likes = realtime?.likes ?? 0;
  const unread = realtime?.unread ?? 0; // messages you haven't read
  const count = (n) => (n ? (n > 99 ? "99+" : n) : undefined);
  const badgeStyle = { backgroundColor: colors.rose, fontFamily: fonts.semibold, fontSize: 11 };
  const c = useColors();
  // Room for the phone's own bottom area: the home indicator on iPhone, the system buttons or gesture bar on Android
  const insets = useSafeAreaInsets();
  if (ready && !me) return <Redirect href="/welcome" />;
  if (me?.onboarded === false) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.rose,
        tabBarInactiveTintColor: c.muted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, height: 54 + insets.bottom, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 6) },
        sceneStyle: { backgroundColor: c.canvas },
      }}
    >
      <Tabs.Screen name="discover" options={{ title: t("nav.discover"), tabBarIcon: icon("heart") }} />
      <Tabs.Screen
        name="likes"
        options={{
          title: t("nav.likes"),
          tabBarIcon: icon("star"),
          tabBarBadge: count(likes),
          tabBarBadgeStyle: badgeStyle,
        }}
      />
      <Tabs.Screen name="matches" options={{ title: t("nav.matches"), tabBarIcon: icon("people") }} />
      <Tabs.Screen name="messages" options={{ title: t("nav.messages"), tabBarIcon: icon("chatbubbles"), tabBarBadge: count(unread), tabBarBadgeStyle: badgeStyle }} />
      <Tabs.Screen name="profile" options={{ title: t("nav.profile"), tabBarIcon: icon("person") }} />
    </Tabs>
  );
}
