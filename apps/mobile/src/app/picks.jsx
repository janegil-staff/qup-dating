// apps/mobile/src/app/picks.jsx
// Today's picks: a few people who fit you best, each with why. The same all day; new ones at midnight (UTC).
import { activeRecently, presenceKey } from "@qup-dating/shared/realtime";
import { pickReason } from "@qup-dating/shared/profile-options";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, I18nManager, Image, Modal, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { useRealtimeContext } from "../lib/realtime";
import { colors, fonts, gradients, shadow } from "../lib/theme";
import { ProfileDetails } from "../components/ProfileCard";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { useColors, useStyles } from "../lib/themeMode";

const align = { textAlign: I18nManager.isRTL ? "right" : "left" };
const HOUR = 3600e3;

export default function Picks() {
  const insets = useSafeAreaInsets();
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me } = useAuth();
  const realtime = useRealtimeContext();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => api.picks().then(setData).catch(() => setData({ picks: [] })), [api]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const answer = async (person, action) => {
    setOpen(null);
    setData((d) => ({ ...d, picks: d.picks.map((p) => (p.id === person.id ? { ...p, decided: action } : p)) }));
    const res = await (action === "like" ? api.like(person.id) : api.pass(person.id)).catch(() => null);
    realtime?.refreshLikes?.();
    if (res?.matched) realtime?.celebrate(res);
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/discover"));
  const left = data?.nextAt ? Date.parse(data.nextAt) - Date.now() : null;
  const needsMore = me && !me.interests?.length && !me.goal;

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <View style={styles.header}>
        <Pressable onPress={back} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel={t("nav.discover")}>
          <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={c.ink} />
        </Pressable>
        <View style={styles.titleRow}>
          <Ionicons name="sparkles" size={24} color={colors.rose} />
          <Text style={[styles.title, align]}>{t("picks.title")}</Text>
        </View>
        <Text style={[styles.subtitle, align]}>{t("picks.subtitle")}</Text>
        {left != null && left > 0 && (
          <Text style={styles.next}>{left < HOUR ? t("picks.newSoon") : t("picks.newIn", { hours: Math.floor(left / HOUR) })}</Text>
        )}
        {needsMore && (
          <Pressable onPress={() => router.push("/profile")} style={styles.tip} accessibilityRole="link">
            <Text style={styles.tipIcon}>💡</Text>
            <Text style={[styles.tipText, align]}>{t("picks.tip")}</Text>
          </Pressable>
        )}
      </View>

      {!data ? (
        <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />
      ) : (
        <FlatList
          data={data.picks}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 10 }}
          contentContainerStyle={[styles.grid, { paddingBottom: 24 + insets.bottom }, data.picks.length === 0 && { flex: 1 }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.rose}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Ionicons name="sparkles" size={34} color={colors.rose} />
              </View>
              <Text style={styles.empty}>{t("picks.empty")}</Text>
            </View>
          }
          renderItem={({ item: p }) => {
            const reason = p.reasons.map((r) => pickReason(t, r)).find(Boolean); // the best one: the photo stays visible
            return (
              <View style={styles.tile}>
                <Pressable onPress={() => setOpen(p)} style={StyleSheet.absoluteFill} accessibilityLabel={`${p.name}, ${p.age}`}>
                  <Image source={{ uri: p.photos[0] }} style={[StyleSheet.absoluteFill, p.decided === "pass" && { opacity: 0.4 }]} />
                  <LinearGradient colors={gradients.cardInfo} locations={[0.35, 0.65, 1]} style={StyleSheet.absoluteFill} />
                  {p.superLikedMe && !p.decided && (
                    <View style={styles.superBadge}>
                      <Ionicons name="star" size={12} color={colors.white} />
                      <Text style={styles.badgeText}>{t("swipe.superLike")}</Text>
                    </View>
                  )}
                  {!!p.decided && (
                    <View style={[styles.decided, { backgroundColor: p.decided === "pass" ? "rgba(0,0,0,0.55)" : colors.rose }]}>
                      <Ionicons name={p.decided === "pass" ? "close" : "heart"} size={12} color={colors.white} />
                      <Text style={styles.badgeText}>{t(p.decided === "pass" ? "picks.passed" : "picks.liked")}</Text>
                    </View>
                  )}
                  <View style={[styles.tileInfo, p.decided && { bottom: 14 }]}>
                    {reason && (
                      <Text style={[styles.reason, align]} numberOfLines={1}>
                        {reason.icon} {reason.text}
                      </Text>
                    )}
                    <Text style={[styles.tileName, align]} numberOfLines={1}>
                      {p.name} <Text style={styles.tileAge}>{p.age} </Text>
                      <VerifiedBadge person={p} size={17} />
                    </Text>
                    {(activeRecently(p) || p.distanceKm != null) && (
                      <View style={styles.tileMeta}>
                        {activeRecently(p) && <View style={styles.tileDot} />}
                        <Text style={[styles.tileMetaText, align]} numberOfLines={1}>
                          {[activeRecently(p) && t(presenceKey(p)), p.distanceKm != null && t("profile.distanceAway", { km: p.distanceKm })].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                    )}
                  </View>
                </Pressable>
                {!p.decided && (
                  <View style={styles.tileActions}>
                    <Pressable onPress={() => answer(p, "pass")} style={[styles.tileButton, { backgroundColor: "rgba(255,255,255,0.92)" }]} accessibilityLabel={`${t("swipe.pass")}: ${p.name}`}>
                      <Ionicons name="close" size={18} color={colors.rose} />
                    </Pressable>
                    <Pressable onPress={() => answer(p, "like")} style={{ flex: 1 }} accessibilityLabel={`${t("swipe.like")}: ${p.name}`}>
                      <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.tileButton}>
                        <Ionicons name="heart" size={18} color={colors.white} />
                      </LinearGradient>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      <Modal visible={!!open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(null)}>
        {open && (
          <View style={{ flex: 1 }}>
            <ProfileDetails
              person={open}
              onClose={() => setOpen(null)}
              footer={<View style={{ height: 90 }} />}
              header={
                open.reasons?.length > 0 && (
                  <View style={styles.reasonRow}>
                    {open.reasons
                      .map((r) => pickReason(t, r))
                      .filter(Boolean)
                      .map((r) => (
                        <Text key={r.text} style={styles.reasonChip}>
                          {r.icon} {r.text}
                        </Text>
                      ))}
                  </View>
                )
              }
            />
            {!open.decided && (
              <View style={styles.detailActions} pointerEvents="box-none">
                <Pressable onPress={() => answer(open, "pass")} style={[styles.round, styles.pass, shadow]} accessibilityLabel={t("swipe.pass")}>
                  <Ionicons name="close" size={28} color={colors.rose} />
                </Pressable>
                <Pressable onPress={() => answer(open, "like")} accessibilityLabel={t("swipe.like")}>
                  <LinearGradient colors={gradients.rose} style={[styles.round, styles.like, shadow]}>
                    <Ionicons name="heart" size={32} color={colors.white} />
                  </LinearGradient>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  header: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14, gap: 4 },
  back: { alignSelf: "flex-start", padding: 4, marginBottom: 6 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 28, color: c.ink },
  subtitle: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: c.muted },
  next: { alignSelf: "flex-start", marginTop: 6, fontFamily: fonts.medium, fontSize: 13, color: c.inkSoft, backgroundColor: c.tint, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, overflow: "hidden" },
  tip: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  tipIcon: { fontSize: 18 },
  tipText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: c.inkSoft },
  grid: { paddingHorizontal: 12, paddingBottom: 24, gap: 10 },
  tile: { flex: 1, aspectRatio: 3 / 4, borderRadius: 22, overflow: "hidden", backgroundColor: colors.plum },
  superBadge: { position: "absolute", top: 10, start: 10, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.superLike, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  decided: { position: "absolute", top: 10, end: 10, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 11 },
  tileInfo: { position: "absolute", left: 12, right: 12, bottom: 54 },
  reason: { alignSelf: "flex-start", maxWidth: "100%", color: colors.white, fontFamily: fonts.medium, fontSize: 11.5, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 6, overflow: "hidden" },
  tileName: { color: colors.white, fontFamily: fonts.bold, fontSize: 19 },
  tileAge: { fontFamily: fonts.regular },
  tileMeta: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  tileDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#34d399" },
  tileMetaText: { flexShrink: 1, color: "rgba(255,255,255,0.85)", fontFamily: fonts.medium, fontSize: 12 },
  tileActions: { position: "absolute", left: 10, right: 10, bottom: 10, flexDirection: "row", gap: 8 },
  tileButton: { flex: 1, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  reasonRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  reasonChip: { fontFamily: fonts.medium, fontSize: 14, color: c.ink, backgroundColor: c.tint, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, overflow: "hidden" },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: c.tint, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", color: c.muted, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  detailActions: { position: "absolute", bottom: 28, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 24 },
  round: { alignItems: "center", justifyContent: "center", borderRadius: 999 },
  pass: { width: 58, height: 58, backgroundColor: c.surface },
  like: { width: 66, height: 66 },
});
