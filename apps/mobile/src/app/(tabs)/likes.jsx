// apps/mobile/src/app/(tabs)/likes.jsx
// Likes You: everyone who liked you and is waiting for an answer. Super likes first.
import { activeRecently, presenceKey } from "@qup-dating/shared/realtime";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, I18nManager, Image, Modal, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { GOALS } from "@qup-dating/shared/profile-options";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { useRealtime, useRealtimeContext } from "../../lib/realtime";
import { colors, fonts, gradients, shadow } from "../../lib/theme";
import { ProfileDetails } from "../../components/ProfileCard";
import { Quote } from "../../components/Quote";
import { VerifiedBadge } from "../../components/VerifiedBadge";
import { useColors, useStyles } from "../../lib/themeMode";

const align = { textAlign: I18nManager.isRTL ? "right" : "left" };

export default function Likes() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api } = useAuth();
  const realtime = useRealtimeContext();
  const [people, setPeople] = useState(null);
  const [open, setOpen] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false); // the list couldn't be loaded: say so, don't show "empty"

  const load = useCallback(
    () =>
      api
        .likesReceived()
        .then((r) => (setPeople(r.people), setFailed(false)))
        .catch(() => (setPeople([]), setFailed(true))),
    [api]
  );
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useRealtime("like:new", load);

  const answer = async (person, action) => {
    setOpen(null);
    setPeople((list) => list.filter((p) => p.id !== person.id));
    const res = await (action === "like" ? api.like(person.id) : api.pass(person.id)).catch(() => null);
    realtime?.refreshLikes?.();
    if (res?.matched) realtime?.celebrate(res);
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <View style={styles.header}>
        <Text style={[styles.title, align]}>{t("likes.title")}</Text>
        <Text style={[styles.subtitle, align]}>{t("likes.subtitle")}</Text>
      </View>

      {!people ? (
        <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />
      ) : (
        <FlatList
          data={people}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 10 }}
          contentContainerStyle={[styles.grid, people.length === 0 && { flex: 1 }]}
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
                <Ionicons name="star" size={34} color={colors.rose} />
              </View>
              <Text style={styles.empty}>{failed ? t("errors.generic") : t("likes.empty")}</Text>
              {failed && (
                <Pressable onPress={load} style={styles.retry} accessibilityRole="button">
                  <Text style={styles.retryText}>{t("verify.tryAgain")}</Text>
                </Pressable>
              )}
            </View>
          }
          renderItem={({ item: p }) => (
            <View style={styles.tile}>
              <Pressable onPress={() => setOpen(p)} style={StyleSheet.absoluteFill} accessibilityLabel={`${p.name}, ${p.age}`}>
                <Image source={{ uri: p.photos[0] }} style={StyleSheet.absoluteFill} />
                <LinearGradient colors={gradients.cardInfo} locations={[0.35, 0.65, 1]} style={StyleSheet.absoluteFill} />
                {p.superLike && (
                  <View style={styles.superBadge}>
                    <Ionicons name="star" size={12} color={colors.white} />
                    <Text style={styles.superBadgeText}>{t("swipe.superLike")}</Text>
                  </View>
                )}
                <View style={styles.tileInfo}>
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
                  {p.quote || p.comment ? (
                    <Text style={[styles.tileComment, align]} numberOfLines={1}>
                      💬 {p.comment || t(p.quote?.photo ? "likes.likedPhoto" : "likes.likedPrompt")}
                    </Text>
                  ) : (
                    p.goal && (
                      <Text style={[styles.tileGoal, align]} numberOfLines={1}>
                        {GOALS[p.goal]} {t(`goal.${p.goal}`)}
                      </Text>
                    )
                  )}
                </View>
              </Pressable>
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
            </View>
          )}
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
                (open.quote || open.comment) && (
                  <View style={styles.liked}>
                    <Text style={[styles.likedLabel, align]}>{t(open.quote?.photo ? "likes.likedPhoto" : "likes.likedPrompt")}</Text>
                    <Quote quote={open.quote} small />
                    {!!open.comment && <Text style={styles.likedComment}>{open.comment}</Text>}
                  </View>
                )
              }
            />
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
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  retry: { backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 12 },
  retryText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 15 },
  screen: { flex: 1, backgroundColor: c.canvas },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
  title: { fontFamily: fonts.bold, fontSize: 28, color: c.ink },
  subtitle: { fontFamily: fonts.regular, fontSize: 15, color: c.muted, marginTop: 2 },
  grid: { paddingHorizontal: 12, paddingBottom: 24, gap: 10 },
  tile: { flex: 1, aspectRatio: 3 / 4, borderRadius: 22, overflow: "hidden", backgroundColor: colors.plum },
  superBadge: { position: "absolute", top: 10, start: 10, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.superLike, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  superBadgeText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 11 },
  tileInfo: { position: "absolute", left: 12, right: 12, bottom: 54 },
  tileName: { color: colors.white, fontFamily: fonts.bold, fontSize: 19 },
  tileAge: { fontFamily: fonts.regular },
  tileComment: { color: colors.white, fontFamily: fonts.medium, fontSize: 12, marginTop: 4, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, overflow: "hidden" },
  liked: { gap: 8, padding: 14, borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  likedLabel: { fontFamily: fonts.semibold, fontSize: 13, color: c.muted },
  likedComment: { alignSelf: "flex-start", backgroundColor: colors.rose, color: colors.white, fontFamily: fonts.regular, fontSize: 15, borderRadius: 18, borderBottomStartRadius: 6, paddingHorizontal: 14, paddingVertical: 9, overflow: "hidden" },
  tileMeta: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  tileDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#34d399" },
  tileMetaText: { flexShrink: 1, color: "rgba(255,255,255,0.85)", fontFamily: fonts.medium, fontSize: 12 },
  tileGoal: { color: "rgba(255,255,255,0.8)", fontFamily: fonts.regular, fontSize: 12.5, marginTop: 2 },
  tileActions: { position: "absolute", left: 10, right: 10, bottom: 10, flexDirection: "row", gap: 8 },
  tileButton: { flex: 1, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: c.tint, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", color: c.muted, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  detailActions: { position: "absolute", bottom: 28, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 24 },
  round: { alignItems: "center", justifyContent: "center", borderRadius: 999 },
  pass: { width: 58, height: 58, backgroundColor: c.surface },
  like: { width: 66, height: 66 },
});
