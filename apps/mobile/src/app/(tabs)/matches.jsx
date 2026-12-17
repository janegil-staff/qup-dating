// apps/mobile/src/app/(tabs)/matches.jsx
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";

export default function Matches() {
  const t = useT();
  const { api } = useAuth();
  const [matches, setMatches] = useState(null);

  // Reload every time the tab is opened
  useFocusEffect(
    useCallback(() => {
      api.matches().then((r) => setMatches(r.matches)).catch(() => setMatches([]));
    }, [api])
  );

  if (!matches) return <ActivityIndicator style={{ flex: 1 }} color={colors.brand} />;

  return (
    <FlatList
      data={matches}
      keyExtractor={(m) => m.id}
      contentContainerStyle={{ padding: 16, gap: 8, flexGrow: 1 }}
      ListEmptyComponent={<Text style={styles.empty}>{t("chat.empty")}</Text>}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push(`/chat/${item.id}`)} style={styles.row}>
          <Avatar person={item.person} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>
              {item.person.name}, {item.person.age}
            </Text>
            {!!item.person.bio && (
              <Text numberOfLines={1} style={styles.bio}>
                {item.person.bio}
              </Text>
            )}
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.white, borderRadius: 18, padding: 12 },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  bio: { color: colors.muted },
  empty: { textAlign: "center", color: colors.muted, marginTop: 80, fontSize: 16 },
});
