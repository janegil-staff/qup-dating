// apps/mobile/src/app/(tabs)/discover.jsx
// Drag the card: right like, left pass, up super like. Or use the buttons. The next person waits behind,
// Undo brings back the last one, and the whole profile opens from the info button.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { KeyboardView } from "../../components/KeyboardView";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors, fonts, gradients, shadow } from "../../lib/theme";
import { Logo } from "../../components/ui";
import { ProfileCard, ProfileDetails, Stamp } from "../../components/ProfileCard";
import { useRealtimeContext } from "../../lib/realtime";
import { LikeComment } from "../../components/LikeComment";
import { LocationPicker } from "../../components/LocationPicker";
import { ReportSheet } from "../../components/safety/ReportSheet";
import { useColors } from "../../lib/themeMode";

const LEAVE_MS = 260;
const SWIPE = 110;

export default function Discover() {
  const t = useT();
  const { api, me, setMe } = useAuth();
  const c = useColors();
  const realtime = useRealtimeContext();
  const [people, setPeople] = useState(null);
  const [superLeft, setSuperLeft] = useState(null);
  const [menu, setMenu] = useState(false);
  const [details, setDetails] = useState(false);
  const [leaving, setLeaving] = useState(null);
  const [last, setLast] = useState(null); // { person } of the last swipe, for Undo
  const [toast, setToast] = useState("");
  const [commenting, setCommenting] = useState(null); // { about, quote } while writing a comment
  const pan = useRef(new Animated.ValueXY()).current;
  const busy = useRef(false);
  const decideRef = useRef(null);

  const load = useCallback(
    () =>
      api
        .discover()
        .then((r) => {
          setPeople(r.people);
          setSuperLeft(r.superLikesLeft ?? null);
        })
        .catch(() => setPeople([])),
    [api]
  );

  useEffect(() => {
    // Everyone sets where they are once, so people near them can find them (the card below asks)
    if (!me?.hasLocation) return;
    load();
    // Location from the phone follows you when you move. Only if permission was already given: never asks here.
    if (me.locationSource === "device") {
      (async () => {
        try {
          const { status } = await Location.getForegroundPermissionsAsync();
          if (status !== "granted") return;
          const position = (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
          const { user } = await api.updateLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
          setMe(user);
        } catch {}
      })();
    }
  }, [me?.hasLocation]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const person = people?.[0];
  const upNext = people?.[1];

  const reset = () => {
    setLeaving(null);
    setDetails(false);
    pan.setValue({ x: 0, y: 0 });
    busy.current = false;
  };
  const springBack = () => Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();

  const decide = async (action, from = { dx: 0, dy: 0 }, extra = {}) => {
    if (!person || busy.current) return;
    if (action === "superlike" && superLeft === 0) {
      setToast(t("errors.superLikeLimit"));
      springBack();
      return;
    }
    busy.current = true;
    setDetails(false);
    setLeaving(action);
    Haptics.impactAsync(action === "pass" ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const call = action === "like" ? api.like : action === "superlike" ? api.superLike : api.pass;
    const request = call(person.id, extra).catch((error) => ({ error }));
    const to = action === "like" ? { x: 600, y: from.dy } : action === "pass" ? { x: -600, y: from.dy } : { x: from.dx, y: -1100 };
    const decided = person;
    Animated.timing(pan, { toValue: to, duration: LEAVE_MS, easing: Easing.in(Easing.quad), useNativeDriver: false }).start(() => {
      setPeople((p) => p.slice(1));
      reset();
    });
    const res = await request;
    if (res?.error) {
      // e.g. the super likes ran out on another device: put the card back
      setPeople((p) => [decided, ...p]);
      setToast(t(errorKey(res.error)));
      if (res.error.code === "errors.superLikeLimit") setSuperLeft(0);
      return;
    }
    if (res?.superLikesLeft != null) setSuperLeft(res.superLikesLeft);
    setLast(res?.matched ? null : { person: decided });
    if (res?.matched) realtime?.celebrate(res);
  };
  decideRef.current = decide;

  const undo = async () => {
    if (!last || busy.current) return;
    const { person: back } = last;
    setLast(null);
    try {
      await api.undo(back.id);
      Haptics.selectionAsync().catch(() => {});
      setPeople((p) => [back, ...(p ?? [])]);
    } catch (err) {
      setToast(t(errorKey(err)));
    }
  };

  // Dragging. Small movements stay taps, so the photo tap zones and buttons keep working.
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => !busy.current && Math.hypot(g.dx, g.dy) > 8,
        onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
        onPanResponderRelease: (_, g) => {
          if (g.dx > SWIPE || g.vx > 0.9) decideRef.current("like", g);
          else if (g.dx < -SWIPE || g.vx < -0.9) decideRef.current("pass", g);
          else if (g.dy < -SWIPE && Math.abs(g.dx) < -g.dy) decideRef.current("superlike", g);
          else Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
        },
        onPanResponderTerminate: () => Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start(),
      }),
    [pan]
  );

  const [reporting, setReporting] = useState(false);
  const skip = () => {
    setPeople((p) => p.slice(1));
    reset();
  };
  const safety = async (kind) => {
    setMenu(false);
    setDetails(false);
    if (kind === "report") return setReporting(true); // the report sheet asks what happened, then blocks
    await api.block(person.id).catch(() => {});
    skip();
  };

  const rotate = pan.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ["-18deg", "0deg", "18deg"] });
  const distance = Animated.add(pan.x.interpolate({ inputRange: [-SWIPE, 0, SWIPE], outputRange: [1, 0, 1], extrapolate: "clamp" }), pan.y.interpolate({ inputRange: [-SWIPE, 0], outputRange: [1, 0], extrapolate: "clamp" }));
  const behindScale = distance.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1], extrapolate: "clamp" });
  const likeOpacity = pan.x.interpolate({ inputRange: [30, SWIPE], outputRange: [0, 1], extrapolate: "clamp" });
  const passOpacity = pan.x.interpolate({ inputRange: [-SWIPE, -30], outputRange: [1, 0], extrapolate: "clamp" });
  const superOpacity = pan.y.interpolate({ inputRange: [-SWIPE, -30], outputRange: [1, 0], extrapolate: "clamp" });

  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.stage} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Logo size={22} light />
          {me?.hasLocation && (
            <Pressable onPress={() => router.push("/picks")} hitSlop={8} style={styles.picksButton} accessibilityRole="button" accessibilityLabel={t("picks.title")}>
              <Ionicons name="sparkles" size={18} color="#ff7aa2" />
            </Pressable>
          )}
        </View>
        {me?.paused && (
          <View style={styles.photoNudge} accessibilityRole="text">
            <Ionicons name="pause-circle" size={22} color={colors.petal} />
            <Text style={styles.photoNudgeText}>{t("settings.pausedBanner")}</Text>
            <Pressable onPress={async () => setMe((await api.setPaused(false)).user)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.photoNudgeLink}>{t("settings.resume")}</Text>
            </Pressable>
          </View>
        )}
        {me && !me.photos?.length && (
          <Pressable onPress={() => router.push("/profile")} style={styles.photoNudge}>
            <Ionicons name="camera" size={20} color={colors.petal} />
            <Text style={styles.photoNudgeText}>{t("photos.needOne")}</Text>
            <Text style={styles.photoNudgeLink}>{t("photos.add")}</Text>
          </Pressable>
        )}

        {!me?.hasLocation ? (
          <KeyboardView>
            <ScrollView contentContainerStyle={styles.whereScroll} keyboardShouldPersistTaps="handled">
              <View style={[styles.where, { backgroundColor: c.surface, borderColor: c.line }]}>
                <View style={styles.whereIcon}>
                  <Ionicons name="location" size={28} color={colors.rose} />
                </View>
                <Text style={[styles.whereTitle, { color: c.ink }]}>{t("location.title")}</Text>
                <Text style={[styles.whereText, { color: c.muted }]}>{t("location.intro")}</Text>
                <LocationPicker onSaved={setMe} />
              </View>
            </ScrollView>
          </KeyboardView>
        ) : !people ? (
          <ActivityIndicator style={{ flex: 1 }} color={colors.rose} />
        ) : person ? (
          <View style={styles.body}>
            <View style={styles.deck}>
              {upNext && (
                <Animated.View style={[StyleSheet.absoluteFill, { opacity: 0.6, transform: [{ scale: behindScale }] }]} pointerEvents="none">
                  <ProfileCard key={upNext.id} person={upNext} />
                </Animated.View>
              )}
              <Animated.View
                key={person.id}
                {...responder.panHandlers}
                style={[StyleSheet.absoluteFill, shadow, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] }]}
              >
                <ProfileCard person={person} onInfo={() => setDetails(true)} onMore={() => setMenu(true)} stamp={leaving} />
                {!leaving && (
                  <>
                    <Stamp kind="like" opacity={likeOpacity} />
                    <Stamp kind="pass" opacity={passOpacity} />
                    <Stamp kind="superlike" opacity={superOpacity} />
                  </>
                )}
              </Animated.View>
            </View>

            <Actions t={t} onUndo={undo} canUndo={!!last} onDecide={(a) => decide(a)} superLeft={superLeft} />
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <View style={styles.emptyIcon}>
              <Ionicons name="heart" size={36} color={colors.rose} />
            </View>
            <Text style={styles.empty}>{t("swipe.empty")}</Text>
            {last && <Actions t={t} onUndo={undo} canUndo onDecide={() => {}} superLeft={superLeft} onlyUndo />}
          </View>
        )}
      </SafeAreaView>

      {!!toast && (
        <View style={styles.toast} pointerEvents="none" accessibilityLiveRegion="polite">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      {/* The whole profile */}
      <Modal visible={details && !!person} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDetails(false)}>
        {person && (
          <View style={{ flex: 1 }}>
            <ProfileDetails
              person={person}
              onClose={() => setDetails(false)}
              onLikeItem={setCommenting}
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
              <Pressable onPress={() => decide("superlike")} style={[styles.round, styles.small, shadow]} accessibilityLabel={t("swipe.superLike")}>
                <Ionicons name="star" size={22} color={colors.superLike} />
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

      <LikeComment
        person={person}
        item={commenting}
        onClose={() => setCommenting(null)}
        onSend={(extra) => {
          setCommenting(null);
          decide("like", undefined, extra);
        }}
      />

      {reporting && person && (
        <ReportSheet
          person={person}
          onClose={() => setReporting(false)}
          onDone={() => {
            setReporting(false);
            skip();
          }}
        />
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
    </View>
  );
}

/** Undo, pass, super like (with what's left today) and like. */
function Actions({ t, onUndo, canUndo, onDecide, superLeft, onlyUndo }) {
  const press = ({ pressed }) => pressed && styles.pressed;
  return (
    <View style={styles.actions}>
      <Pressable onPress={onUndo} disabled={!canUndo} style={(s) => [styles.round, styles.small, !canUndo && styles.disabled, press(s)]} accessibilityLabel={t("swipe.undo")}>
        <Ionicons name="arrow-undo" size={22} color={colors.undo} />
      </Pressable>
      {!onlyUndo && (
        <>
          <Pressable onPress={() => onDecide("pass")} style={(s) => [styles.round, styles.pass, press(s)]} accessibilityLabel={t("swipe.pass")}>
            <Ionicons name="close" size={34} color={colors.rose} />
          </Pressable>
          <Pressable onPress={() => onDecide("superlike")} style={(s) => [styles.round, styles.small, press(s)]} accessibilityLabel={t("swipe.superLike")}>
            <Ionicons name="star" size={22} color={colors.superLike} />
            {superLeft != null && (
              <View style={styles.count}>
                <Text style={styles.countText}>{superLeft}</Text>
              </View>
            )}
          </Pressable>
          <Pressable onPress={() => onDecide("like")} style={press} accessibilityLabel={t("swipe.like")}>
            <LinearGradient colors={gradients.rose} style={[styles.round, styles.like]}>
              <Ionicons name="heart" size={38} color={colors.white} />
            </LinearGradient>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  header: { alignItems: "center", paddingVertical: 10 },
  picksButton: { position: "absolute", end: 16, top: 6, width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  photoNudge: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, marginBottom: 10, padding: 12, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  photoNudgeText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.white },
  photoNudgeLink: { fontFamily: fonts.semibold, fontSize: 14, color: colors.petal },
  body: { flex: 1, paddingHorizontal: 12, paddingBottom: 14 },
  deck: { flex: 1 },
  actions: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 18, marginTop: 16 },
  round: { alignItems: "center", justifyContent: "center", borderRadius: 999 },
  small: { width: 50, height: 50, backgroundColor: colors.white },
  pass: { width: 64, height: 64, backgroundColor: colors.white },
  like: { width: 76, height: 76, shadowColor: colors.rose, shadowOpacity: 0.6, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  disabled: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.9 }] },
  count: { position: "absolute", top: -3, end: -3, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.superLike, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.night },
  countText: { color: colors.white, fontFamily: fonts.bold, fontSize: 11 },
  whereScroll: { flexGrow: 1, justifyContent: "center", padding: 16 },
  where: { borderRadius: 28, padding: 22, gap: 12, borderWidth: 1 },
  whereIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: "rgba(236,28,92,0.15)", alignItems: "center", justifyContent: "center" },
  whereTitle: { fontFamily: fonts.bold, fontSize: 26 },
  whereText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, marginBottom: 4 },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 18 },
  emptyIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: "rgba(236,28,92,0.15)", borderWidth: 1, borderColor: "rgba(236,28,92,0.4)", alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", color: "rgba(255,255,255,0.8)", fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  toast: { position: "absolute", bottom: 24, left: 20, right: 20, backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, ...shadow },
  toastText: { textAlign: "center", fontFamily: fonts.medium, fontSize: 14, color: colors.plum },
  detailSafety: { flexDirection: "row", justifyContent: "center", gap: 28, paddingTop: 10, paddingBottom: 90 },
  detailSafetyText: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  detailActions: { position: "absolute", bottom: 28, left: 0, right: 0, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 20 },
  passSmall: { width: 58, height: 58, backgroundColor: colors.white },
  likeSmall: { width: 66, height: 66 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(45,10,36,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 12, paddingBottom: 40 },
  sheetRow: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  sheetText: { fontFamily: fonts.medium, fontSize: 17, color: colors.danger },
});
