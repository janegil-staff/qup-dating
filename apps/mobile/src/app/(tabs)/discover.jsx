// apps/mobile/src/app/(tabs)/discover.jsx
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors, fonts, gradients, shadow } from "../../lib/theme";
import { Logo, PrimaryButton } from "../../components/ui";
import { Avatar } from "../../components/Avatar";

export default function Discover() {
  const t = useT();
  const { api, me, setMe } = useAuth();
  const [people, setPeople] = useState(null);
  const [match, setMatch] = useState(null);
  const [menu, setMenu] = useState(false);

  const load = useCallback(() => api.discover().then((r) => setPeople(r.people)).catch(() => setPeople([])), [api]);

  useEffect(() => {
    (async () => {
      // Ask for location once so "near me" works
      if (me && !me.hasLocation) {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === "granted") {
            const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            const { user } = await api.updateLocation({ lat: coords.latitude, lng: coords.longitude });
            setMe(user);
          }
        } catch {}
      }
      load();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const person = people?.[0];
  const next = () => setPeople((p) => p.slice(1));

  const decide = async (action) => {
    try {
      const res = action === "like" ? await api.like(person.id) : await api.pass(person.id);
      if (res.matched) setMatch(res);
    } catch {}
    next();
  };
  const safety = async (kind) => {
    setMenu(false);
    try {
      if (kind === "block") await api.block(person.id);
      else await api.report(person.id, "other");
    } catch {}
    next();
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <View style={styles.header}>
        <Logo size={22} />
      </View>
      {me && !me.photos?.length && (
        <Pressable onPress={() => router.push("/profile")} style={styles.photoNudge}>
          <Ionicons name="camera" size={22} color={colors.rose} />
          <Text style={styles.photoNudgeText}>{t("photos.needOne")}</Text>
          <Text style={styles.photoNudgeLink}>{t("photos.add")}</Text>
        </Pressable>
      )}

      {!people ? (
        <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />
      ) : person ? (
        <View style={styles.body}>
          <View style={[styles.card, shadow]}>
            {person.photos?.[0] ? (
              <Image source={{ uri: person.photos[0] }} style={StyleSheet.absoluteFill} />
            ) : (
              <Avatar person={person} size={400} radius={0} style={StyleSheet.absoluteFill} />
            )}
            <LinearGradient colors={gradients.cardFade} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
            <Pressable onPress={() => setMenu(true)} hitSlop={10} style={styles.more}>
              <Ionicons name="ellipsis-horizontal" size={22} color={colors.white} />
            </Pressable>
            <View style={styles.info}>
              <Text style={styles.name}>
                {person.name}, {person.age}
              </Text>
              {person.distanceKm != null && (
                <View style={styles.distance}>
                  <Ionicons name="location" size={15} color="rgba(255,255,255,0.85)" />
                  <Text style={styles.distanceText}>{t("profile.distanceAway", { km: person.distanceKm })}</Text>
                </View>
              )}
              {!!person.bio && (
                <Text style={styles.bio} numberOfLines={2}>
                  {person.bio}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable onPress={() => decide("pass")} style={[styles.round, styles.pass, shadow]} accessibilityLabel={t("swipe.pass")}>
              <Ionicons name="close" size={36} color={colors.rose} />
            </Pressable>
            <Pressable onPress={() => decide("like")} accessibilityLabel={t("swipe.like")}>
              <LinearGradient colors={gradients.rose} style={[styles.round, styles.like, shadow, { shadowColor: colors.rose }]}>
                <Ionicons name="heart" size={40} color={colors.white} />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <View style={styles.emptyIcon}>
            <Ionicons name="heart-outline" size={40} color={colors.rose} />
          </View>
          <Text style={styles.empty}>{t("swipe.empty")}</Text>
        </View>
      )}

      {/* Report / block */}
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setMenu(false)}>
          <View style={styles.sheet}>
            <Pressable onPress={() => safety("report")} style={styles.sheetRow}>
              <Ionicons name="flag-outline" size={22} color={colors.danger} />
              <Text style={styles.sheetText}>{t("safety.report")}</Text>
            </Pressable>
            <Pressable onPress={() => safety("block")} style={styles.sheetRow}>
              <Ionicons name="ban-outline" size={22} color={colors.danger} />
              <Text style={styles.sheetText}>{t("safety.block")}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* It's a match */}
      <Modal visible={!!match} transparent animationType="fade" onRequestClose={() => setMatch(null)}>
        <Pressable style={styles.overlay} onPress={() => setMatch(null)}>
          <View style={styles.matchBox}>
            {match && <Avatar person={match.person} size={110} />}
            <Text style={styles.matchTitle}>{t("swipe.itsAMatch")}</Text>
            <Text style={styles.matchText}>{match && t("swipe.matchWith", { name: match.person.name })}</Text>
            <PrimaryButton
              label={t("chat.send")}
              style={{ alignSelf: "stretch" }}
              onPress={() => {
                const id = match.matchId;
                setMatch(null);
                router.push(`/chat/${id}`);
              }}
            />
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.blush },
  header: { alignItems: "center", paddingVertical: 10 },
  photoNudge: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.petal },
  photoNudgeText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.plum },
  photoNudgeLink: { fontFamily: fonts.semibold, fontSize: 14, color: colors.rose },
  body: { flex: 1, paddingHorizontal: 16, paddingBottom: 18 },
  card: { flex: 1, borderRadius: 28, overflow: "hidden", backgroundColor: colors.petal },
  more: { position: "absolute", top: 14, end: 14, backgroundColor: "rgba(0,0,0,0.3)", borderRadius: 999, padding: 6 },
  info: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 22, paddingBottom: 56, gap: 6 },
  name: { color: colors.white, fontFamily: fonts.bold, fontSize: 32 },
  distance: { flexDirection: "row", alignItems: "center", gap: 4 },
  distanceText: { color: "rgba(255,255,255,0.88)", fontFamily: fonts.medium, fontSize: 15 },
  bio: { color: colors.white, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  actions: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 28, marginTop: -36 },
  round: { alignItems: "center", justifyContent: "center", borderRadius: 999 },
  pass: { width: 68, height: 68, backgroundColor: colors.white },
  like: { width: 84, height: 84 },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 18 },
  emptyIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.petal, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", color: colors.muted, fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(45,10,36,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 12, paddingBottom: 40 },
  sheetRow: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  sheetText: { fontFamily: fonts.medium, fontSize: 17, color: colors.danger },
  overlay: { flex: 1, backgroundColor: "rgba(45,10,36,0.8)", justifyContent: "center", padding: 24 },
  matchBox: { backgroundColor: colors.white, borderRadius: 28, padding: 28, gap: 12, alignItems: "center" },
  matchTitle: { fontSize: 30, fontFamily: fonts.bold, color: colors.rose, marginTop: 8 },
  matchText: { color: colors.muted, fontFamily: fonts.regular, fontSize: 16, textAlign: "center", marginBottom: 8 },
});
