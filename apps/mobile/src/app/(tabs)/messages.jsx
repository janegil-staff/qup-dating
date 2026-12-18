// apps/mobile/src/app/(tabs)/messages.jsx
// Your conversations, newest first, with unread counts. New matches without messages are under Matches.
import { VerifiedBadge } from "../../components/VerifiedBadge";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "../../lib/i18n";
import { useMatchList } from "../../lib/useMatchList";
import { colors, fonts } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";
import { useColors, useStyles } from "../../lib/themeMode";
import { EmptyList } from "../../components/EmptyList";

function OnlineDot({ size = 14, style }) {
  const styles = useStyles(makeStyles);
  return <View style={[styles.dot, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

export default function Messages() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { t, locale } = useI18n();
  const matches = useMatchList();

  if (!matches) return <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />;

  const chats = matches.filter((m) => m.lastMessage);
  const open = (id) => router.push(`/chat/${id}`);

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <Text style={styles.title}>{t("nav.messages")}</Text>
      <FlatList
        data={chats}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ paddingBottom: 24, flexGrow: 1 }}
        ListEmptyComponent={<EmptyList icon="chatbubbles-outline" text={t("chat.noMessages")} href="/matches" action={t("chat.toMatches")} />}
        renderItem={({ item: m }) => (
          <Pressable onPress={() => open(m.id)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.tint + "55" }]}>
            <View>
              <Avatar person={m.person} size={58} />
              {m.person.online && <OnlineDot style={{ position: "absolute", bottom: 1, end: 1 }} />}
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.rowTop}>
                <Text numberOfLines={1} style={[styles.name, m.unread > 0 && { fontFamily: fonts.bold }]}>
                  {m.person.name} <VerifiedBadge person={m.person} size={15} />
                </Text>
                <Text style={[styles.time, m.unread > 0 && { color: colors.rose, fontFamily: fonts.semibold }]}>{timeAgo(m.lastMessage.createdAt, locale)}</Text>
              </View>
              <View style={styles.rowTop}>
                <Text numberOfLines={1} style={[styles.preview, m.unread > 0 && { color: c.ink, fontFamily: fonts.medium }]}>
                  {m.lastMessage.mine ? "✓ " : ""}
                  {m.lastMessage.kind === "call" ? `📹 ${t("call.title")}` : m.lastMessage.kind === "photo" ? `📷 ${t("chat.photo")}` : m.lastMessage.kind === "gif" ? "GIF" : m.lastMessage.text || "❤️"}
                </Text>
                {m.unread > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{m.unread}</Text>
                  </View>
                )}
              </View>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  title: { fontFamily: fonts.bold, fontSize: 28, color: c.ink, textAlign: "center", paddingVertical: 12 },
  dot: { backgroundColor: "#10b981", borderWidth: 2.5, borderColor: c.surface },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 11 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  name: { flex: 1, fontSize: 17, fontFamily: fonts.semibold, color: c.ink },
  time: { fontSize: 12, fontFamily: fonts.regular, color: c.muted },
  preview: { flex: 1, fontSize: 14, fontFamily: fonts.regular, color: c.muted },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.rose, alignItems: "center", justifyContent: "center" },
  badgeText: { color: colors.white, fontFamily: fonts.bold, fontSize: 12 },
});
