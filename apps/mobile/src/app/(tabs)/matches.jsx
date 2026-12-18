// apps/mobile/src/app/(tabs)/matches.jsx
import { VerifiedBadge } from "../../components/VerifiedBadge";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { useRealtime } from "../../lib/realtime";
import { colors, fonts, gradients } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";
import { useColors, useStyles } from "../../lib/themeMode";

function OnlineDot({ size = 14, style }) {
  const styles = useStyles(makeStyles);
  return <View style={[styles.dot, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

export default function Matches() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { t, locale } = useI18n();
  const { api } = useAuth();
  const [matches, setMatches] = useState(null);

  const load = useCallback(() => api.matches().then((r) => setMatches(r.matches)).catch(() => setMatches([])), [api]);
  useFocusEffect(useCallback(() => void load(), [load])); // reload every time the tab opens

  // Live updates
  useRealtime("message:new", ({ matchId, message }) =>
    setMatches((list) => {
      if (!list) return list;
      const m = list.find((x) => x.id === matchId);
      if (!m) return list;
      const counts = !message.mine && !(message.kind === "call" && message.call?.status !== "missed"); // an answered call isn't unread
      const updated = { ...m, lastMessage: message, lastMessageAt: message.createdAt, unread: counts ? m.unread + 1 : m.unread };
      return [updated, ...list.filter((x) => x.id !== matchId)];
    })
  );
  useRealtime("match:new", () => load());
  useRealtime("match:ended", () => load()); // someone deleted their account
  useRealtime("presence", ({ userId, online, lastActiveAt }) =>
    setMatches((list) => list?.map((m) => (m.person.id === userId ? { ...m, person: { ...m.person, online, lastActiveAt } } : m)))
  );

  if (!matches) return <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />;

  const fresh = matches.filter((m) => !m.lastMessage);
  const chats = matches.filter((m) => m.lastMessage);
  const open = (id) => router.push(`/chat/${id}`);

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <Text style={styles.title}>{t("nav.matches")}</Text>
      <FlatList
        data={chats}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ paddingBottom: 24, flexGrow: 1 }}
        ListHeaderComponent={
          <>
            {fresh.length > 0 && (
              <View style={{ marginBottom: 18 }}>
                <Text style={styles.section}>{t("chat.newMatches")}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}>
                  {fresh.map((m) => (
                    <Pressable key={m.id} onPress={() => open(m.id)} style={styles.fresh}>
                      <LinearGradient colors={gradients.rose} style={styles.ring}>
                        <View style={styles.ringInner}>
                          <Avatar person={m.person} size={66} />
                        </View>
                      </LinearGradient>
                      {m.person.online && <OnlineDot style={{ position: "absolute", top: 58, end: 4 }} />}
                      <Text numberOfLines={1} style={styles.freshName}>
                        {m.person.name}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}
            {chats.length > 0 && <Text style={styles.section}>{t("chat.messages")}</Text>}
          </>
        }
        ListEmptyComponent={
          fresh.length ? null : (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Ionicons name="chatbubbles-outline" size={36} color={colors.rose} />
              </View>
              <Text style={styles.empty}>{t("chat.empty")}</Text>
            </View>
          )
        }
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
  section: { fontFamily: fonts.semibold, fontSize: 14, color: c.muted, paddingHorizontal: 16, marginBottom: 10 },
  fresh: { width: 78, alignItems: "center", gap: 6 },
  ring: { width: 78, height: 78, borderRadius: 39, alignItems: "center", justifyContent: "center" },
  ringInner: { width: 72, height: 72, borderRadius: 36, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
  freshName: { fontFamily: fonts.medium, fontSize: 13, color: c.ink },
  dot: { backgroundColor: "#10b981", borderWidth: 2.5, borderColor: c.surface },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 11 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  name: { flex: 1, fontSize: 17, fontFamily: fonts.semibold, color: c.ink },
  time: { fontSize: 12, fontFamily: fonts.regular, color: c.muted },
  preview: { flex: 1, fontSize: 14, fontFamily: fonts.regular, color: c.muted },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.rose, alignItems: "center", justifyContent: "center" },
  badgeText: { color: colors.white, fontFamily: fonts.bold, fontSize: 12 },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 18 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: c.tint, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", color: c.muted, fontFamily: fonts.regular, fontSize: 17 },
});
