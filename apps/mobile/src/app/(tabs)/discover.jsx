// apps/mobile/src/app/(tabs)/discover.jsx
// Dark stage, big card, the next person waiting behind it. Like and pass send the card flying with a stamp;
// the info button opens the whole profile. Dragging the card comes in the next part.
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors, fonts, gradients, shadow } from "../../lib/theme";
import { Logo } from "../../components/ui";
import { ProfileCard, ProfileDetails } from "../../components/ProfileCard";
import { useRealtimeContext } from "../../lib/realtime";

const LEAVE_MS = 300;

export default function Discover() {
  const t = useT();
  const { api, me, setMe } = useAuth();
  const realtime = useRealtimeContext();
  const [people, setPeople] = useState(null);
  const [menu, setMenu] = useState(false);
  const [details, setDetails] = useState(false);
  const [leaving, setLeaving] = useState(null);
  const fly = useRef(new Animated.Value(0)).current; // -1 pass … 0 … 1 like
  const enter = useRef(new Animated.Value(1)).current;
  const busy = useRef(false);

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
  const upNext = people?.[1];

  const next = () => {
    setPeople((p) => p.slice(1));
    setLeaving(null);
    setDetails(false);
    fly.setValue(0);
    enter.setValue(0.94);
    Animated.spring(enter, { toValue: 1, useNativeDriver: true, friction: 7 }).start();
    busy.current = false;
  };

  const decide = async (action) => {
    if (!person || busy.current) return;
    busy.current = true;
    setDetails(false);
    setLeaving(action);
    Haptics.impactAsync(action === "like" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const request = (action === "like" ? api.like(person.id) : api.pass(person.id)).catch(() => null);
    Animated.timing(fly, { toValue: action === "like" ? 1 : -1, duration: LEAVE_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(next);
    const res = await request;
    if (res?.matched) realtime?.celebrate(res);
  };

  const safety = async (kind) => {
    setMenu(false);
    setDetails(false);
    try {
      if (kind === "block") await api.block(person.id);
      else await api.report(person.id, "other");
    } catch {}
    next();
  };

  const cardStyle = {
    transform: [
      { translateX: fly.interpolate({ inputRange: [-1, 1], outputRange: [-520, 520] }) },
      { rotate: fly.interpolate({ inputRange: [-1, 1], outputRange: ["-18deg", "18deg"] }) },
      { scale: enter },
    ],
  };

  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.stage} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Logo size={22} light />
        </View>
        {me && !me.photos?.length && (
          <Pressable onPress={() => router.push("/profile")} style={styles.photoNudge}>
            <Ionicons name="camera" size={20} color={colors.petal} />
            <Text style={styles.photoNudgeText}>{t("photos.needOne")}</Text>
            <Text style={styles.photoNudgeLink}>{t("photos.add")}</Text>
          </Pressable>
        )}

        {!people ? (
          <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />
        ) : person ? (
          <View style={styles.body}>
            <View style={styles.deck}>
              {upNext && (
                <View style={[StyleSheet.absoluteFill, styles.behind]} pointerEvents="none">
                  <ProfileCard key={upNext.id} person={upNext} />
                </View>
              )}
              <Animated.View key={person.id} style={[StyleSheet.absoluteFill, shadow, cardStyle]}>
                <ProfileCard person={person} onInfo={() => setDetails(true)} onMore={() => setMenu(true)} stamp={leaving} />
              </Animated.View>
            </View>

            <View style={styles.actions}>
              <Pressable onPress={() => decide("pass")} style={({ pressed }) => [styles.round, styles.pass, pressed && styles.pressed]} accessibilityLabel={t("swipe.pass")}>
                <Ionicons name="close" size={34} color={colors.rose} />
              </Pressable>
              <Pressable onPress={() => decide("like")} style={({ pressed }) => pressed && styles.pressed} accessibilityLabel={t("swipe.like")}>
                <LinearGradient colors={gradients.rose} style={[styles.round, styles.like]}>
                  <Ionicons name="heart" size={40} color={colors.white} />
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <View style={styles.emptyIcon}>
              <Ionicons name="heart" size={36} color={colors.rose} />
            </View>
            <Text style={styles.empty}>{t("swipe.empty")}</Text>
          </View>
        )}
      </SafeAreaView>

      {/* The whole profile */}
      <Modal visible={details && !!person} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDetails(false)}>
        {person && (
          <View style={{ flex: 1 }}>
            <ProfileDetails
              person={person}
              onClose={() => setDetails(false)}
              footer={
                <View style={styles.detailSafety}>
                  <Pressable onPress={() => safety("report")} hitSlop={8}>
                    <Text style={styles.detailSafetyText}>{t("safety.report")}</Text>
                  </Pressable>
                  <Pressable onPress={() => safety("block")} hitSlop={8}>
                    <Text style={styles.detailSafetyText}>{t("safety.block")}</Text>
                  </Pressable>
                </View>
              }
            />
            <View style={styles.detailActions} pointerEvents="box-none">
              <Pressable onPress={() => decide("pass")} style={[styles.round, styles.passSmall, shadow]} accessibilityLabel={t("swipe.pass")}>
                <Ionicons name="close" size={28} color={colors.rose} />
              </Pressable>
              <Pressable onPress={() => decide("like")} accessibilityLabel={t("swipe.like")}>
                <LinearGradient colors={gradients.rose} style={[styles.round, styles.likeSmall, shadow]}>
                  <Ionicons name="heart" size={32} color={colors.white} />
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        )}
      </Modal>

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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  header: { alignItems: "center", paddingVertical: 10 },
  photoNudge: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, marginBottom: 10, padding: 12, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  photoNudgeText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.white },
  photoNudgeLink: { fontFamily: fonts.semibold, fontSize: 14, color: colors.petal },
  body: { flex: 1, paddingHorizontal: 12, paddingBottom: 14 },
  deck: { flex: 1 },
  behind: { transform: [{ scale: 0.94 }], opacity: 0.55 },
  actions: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 30, marginTop: 16 },
  round: { alignItems: "center", justifyContent: "center", borderRadius: 999 },
  pass: { width: 66, height: 66, backgroundColor: colors.white },
  like: { width: 80, height: 80, shadowColor: colors.rose, shadowOpacity: 0.6, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  pressed: { transform: [{ scale: 0.92 }] },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 18 },
  emptyIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: "rgba(236,28,92,0.15)", borderWidth: 1, borderColor: "rgba(236,28,92,0.4)", alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", color: "rgba(255,255,255,0.8)", fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  detailSafety: { flexDirection: "row", justifyContent: "center", gap: 28, paddingTop: 10, paddingBottom: 90 },
  detailSafetyText: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  detailActions: { position: "absolute", bottom: 28, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 24 },
  passSmall: { width: 58, height: 58, backgroundColor: colors.white },
  likeSmall: { width: 66, height: 66 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(45,10,36,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 12, paddingBottom: 40 },
  sheetRow: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  sheetText: { fontFamily: fonts.medium, fontSize: 17, color: colors.danger },
});
