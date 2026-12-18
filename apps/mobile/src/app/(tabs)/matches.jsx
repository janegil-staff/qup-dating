// apps/mobile/src/app/(tabs)/matches.jsx
// New matches: people you matched with and haven't written to yet, as photo cards. Tap one to say hi.
// Conversations are under Messages.
import { ActivityIndicator, FlatList, Image, Pressable, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "../../lib/i18n";
import { useMatchList } from "../../lib/useMatchList";
import { colors, fonts } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";
import { VerifiedBadge } from "../../components/VerifiedBadge";
import { EmptyList } from "../../components/EmptyList";
import { useStyles } from "../../lib/themeMode";

const GAP = 12;
const PAD = 16;

export default function Matches() {
  const styles = useStyles(makeStyles);
  const { t, locale } = useI18n();
  const matches = useMatchList();
  const { width } = useWindowDimensions();
  const cardWidth = (width - PAD * 2 - GAP) / 2;

  if (!matches) return <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />;
  const fresh = matches.filter((m) => !m.lastMessage);

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <Text style={styles.title}>{t("chat.newMatches")}</Text>
      <FlatList
        data={fresh}
        keyExtractor={(m) => m.id}
        numColumns={2}
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 24, gap: GAP, flexGrow: 1 }}
        ListEmptyComponent={
          matches.length ? (
            <EmptyList icon="heart-outline" text={t("chat.noNewMatches")} href="/messages" action={t("chat.toMessages")} />
          ) : (
            <EmptyList icon="heart-outline" text={t("chat.empty")} href="/discover" action={t("nav.discover")} />
          )
        }
        renderItem={({ item: m }) => (
          <Pressable onPress={() => router.push(`/chat/${m.id}`)} style={({ pressed }) => [styles.card, { width: cardWidth, opacity: pressed ? 0.85 : 1 }]} accessibilityRole="button" accessibilityLabel={m.person.name}>
            {m.person.photos?.[0] ? (
              <Image source={{ uri: m.person.photos[0] }} style={styles.photo} />
            ) : (
              <View style={[styles.photo, { alignItems: "center", justifyContent: "center" }]}>
                <Avatar person={m.person} size={80} />
              </View>
            )}
            <LinearGradient colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.75)"]} style={styles.shade}>
              <View style={styles.nameRow}>
                {m.person.online && <View style={styles.online} />}
                <Text numberOfLines={1} style={styles.name}>
                  {m.person.name}
                  {m.person.age ? `, ${m.person.age}` : ""}
                </Text>
                <VerifiedBadge person={m.person} size={15} />
              </View>
              <Text style={styles.when}>{timeAgo(m.createdAt, locale)}</Text>
            </LinearGradient>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  title: { fontFamily: fonts.bold, fontSize: 28, color: c.ink, textAlign: "center", paddingVertical: 12 },
  card: { aspectRatio: 3 / 4, borderRadius: 22, overflow: "hidden", backgroundColor: c.surface2, borderWidth: 1, borderColor: c.line },
  photo: { width: "100%", height: "100%" },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 36, paddingBottom: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  online: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#34d399" },
  name: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.white },
  when: { fontFamily: fonts.regular, fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 2 },
});
