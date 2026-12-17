// apps/mobile/src/app/(tabs)/matches.jsx
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useI18n } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { timeAgo } from "../../lib/time";
import { colors, fonts } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";

export default function Matches() {
  const { t, locale } = useI18n();
  const { api } = useAuth();
  const [matches, setMatches] = useState(null);

  // Reload every time the tab is opened
  useFocusEffect(
    useCallback(() => {
      api.matches().then((r) => setMatches(r.matches)).catch(() => setMatches([]));
    }, [api])
  );

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <Text style={styles.title}>{t("nav.matches")}</Text>
      {!matches ? (
        <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Ionicons name="chatbubbles-outline" size={36} color={colors.rose} />
              </View>
              <Text style={styles.empty}>{t("chat.empty")}</Text>
            </View>
          }
          renderItem={({ item }) => {
            const fresh = !item.lastMessageAt;
            return (
              <Pressable onPress={() => router.push(`/chat/${item.id}`)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
                <Avatar person={item.person} size={64} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.name}>
                    {item.person.name}, {item.person.age}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {timeAgo(item.lastMessageAt ?? item.createdAt, locale)}
                  </Text>
                </View>
                {fresh ? <View style={styles.newDot} /> : <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.blush },
  title: { fontFamily: fonts.bold, fontSize: 28, color: colors.plum, textAlign: "center", paddingVertical: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 },
  separator: { height: 1, backgroundColor: colors.border, marginStart: 78 },
  name: { fontSize: 18, fontFamily: fonts.semibold, color: colors.plum },
  sub: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14 },
  newDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.rose },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 18 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.petal, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", color: colors.muted, fontFamily: fonts.regular, fontSize: 17 },
});
