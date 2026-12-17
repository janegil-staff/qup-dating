// apps/mobile/src/components/Verify.jsx
// "Verified profile" on the profile tab: get a pose, take a selfie copying it, send it for review.
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, I18nManager, Image, Modal, Platform, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { VERIFY_POSES } from "@qup-dating/shared/schemas";
import { submitSelfie } from "@qup-dating/shared/api";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { useRealtime } from "../lib/realtime";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { pickPhoto, withDetail } from "../lib/pickPhoto";
import { VERIFIED_BLUE } from "./VerifiedBadge";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const align = { textAlign: I18nManager.isRTL ? "right" : "left" };

export function Verify() {
  const t = useT();
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { api, me, setMe } = useAuth();
  const [started, setStarted] = useState(null); // { pose, upload } while the sheet is open
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const v = me?.verification ?? { status: "none" };

  // The admin's decision arrives live
  useRealtime("verification:update", () => {
    api
      .me()
      .then(({ user }) => setMe(user))
      .catch(() => {});
  });

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      setStarted(await api.verifyStart());
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  const approved = v.status === "approved";
  const canStart = v.status === "none" || v.status === "rejected";
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.icon, approved && { backgroundColor: "rgba(29,155,240,0.15)" }]}>
          <Ionicons name={approved ? "checkmark-circle" : v.status === "pending" ? "time-outline" : "checkmark-circle-outline"} size={28} color={approved ? VERIFIED_BLUE : c.muted} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.title, align]}>{v.status === "rejected" ? t("verify.rejected") : t("verify.title")}</Text>
          <Text style={[styles.text, align]}>
            {approved
              ? t("verify.approved")
              : v.status === "pending"
                ? t("verify.pending")
                : v.status === "rejected" && v.reason
                  ? t(`verify.reason${cap(v.reason)}`)
                  : t("verify.intro")}
          </Text>
        </View>
      </View>
      {canStart && (
        <Pressable onPress={start} disabled={busy} style={({ pressed }) => [styles.button, (pressed || busy) && { opacity: 0.8 }]} accessibilityRole="button">
          <Ionicons name="shield-checkmark" size={18} color={colors.white} />
          <Text style={styles.buttonText}>{v.status === "rejected" ? t("verify.tryAgain") : t("verify.start")}</Text>
        </Pressable>
      )}
      {!!error && <Text style={styles.error}>{error}</Text>}
      {started && <SelfieSheet started={started} onClose={() => setStarted(null)} onSent={(user) => (setMe(user), setStarted(null))} />}
    </View>
  );
}

function Wiggle({ children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: -1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
      { iterations: 2 }
    ).start();
  }, [v]);
  const rotate = v.interpolate({ inputRange: [-1, 1], outputRange: ["-8deg", "8deg"] });
  return <Animated.View style={{ transform: [{ rotate }] }}>{children}</Animated.View>;
}

function SelfieSheet({ started, onClose, onSent }) {
  const t = useT();
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { api } = useAuth();
  const [file, setFile] = useState(null); // data URI on phones, File on the web build
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const preview = file && (typeof file === "string" ? file : Platform.OS === "web" ? URL.createObjectURL(file) : null);

  const take = async () => {
    setError("");
    try {
      const picked = await pickPhoto({ camera: true });
      if (picked) setFile(picked);
    } catch (err) {
      setError(withDetail(t("errors.photoUpload"), { detail: `camera: ${err?.message ?? err}` }));
    }
  };

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const { user } = await submitSelfie(api, started, file);
      onSent(user);
    } catch (err) {
      setError(withDetail(t(errorKey(err)), err));
      setBusy(false);
    }
  };

  const poseName = t(`verify.pose${cap(started.pose)}`);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={t("swipe.close")} />
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{t("verify.title")}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t("swipe.close")}>
              <Ionicons name="close" size={24} color={c.muted} />
            </Pressable>
          </View>

          {preview ? (
            <View>
              <Image source={{ uri: preview }} style={styles.preview} />
              <View style={styles.poseTag}>
                <Text style={{ fontSize: 18 }}>{VERIFY_POSES[started.pose]}</Text>
                <Text style={styles.poseTagText}>{poseName}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.poseBox}>
              <Text style={styles.copyPose}>{t("verify.copyPose")}</Text>
              <Wiggle>
                <Text style={styles.poseEmoji}>{VERIFY_POSES[started.pose]}</Text>
              </Wiggle>
              <Text style={styles.poseName}>{poseName}</Text>
            </View>
          )}

          <Text style={styles.privacy}>{t("verify.privacy")}</Text>
          {!!error && <Text style={styles.error}>{error}</Text>}

          <View style={{ flexDirection: "row", gap: 10 }}>
            {preview ? (
              <>
                <Pressable onPress={take} disabled={busy} style={[styles.secondary, { flex: 1 }]}>
                  <Text style={styles.secondaryText}>{t("verify.retake")}</Text>
                </Pressable>
                <Pressable onPress={send} disabled={busy} style={({ pressed }) => [styles.button, { flex: 1, marginTop: 0 }, (pressed || busy) && { opacity: 0.8 }]}>
                  <Text style={styles.buttonText}>{t("verify.send")}</Text>
                </Pressable>
              </>
            ) : (
              <Pressable onPress={take} style={({ pressed }) => [styles.button, { flex: 1, marginTop: 0 }, pressed && { opacity: 0.8 }]}>
                <Ionicons name="camera" size={20} color={colors.white} />
                <Text style={styles.buttonText}>{t("verify.takeSelfie")}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c) => ({
  card: { backgroundColor: c.surface, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: c.line },
  row: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  icon: { width: 48, height: 48, borderRadius: 16, backgroundColor: c.tint, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.semibold, fontSize: 17, color: c.ink },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.muted },
  button: { marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: VERIFIED_BLUE, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 20 },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.white },
  secondary: { alignItems: "center", justifyContent: "center", borderRadius: 999, paddingVertical: 13, borderWidth: 1, borderColor: c.line },
  secondaryText: { fontFamily: fonts.semibold, fontSize: 15, color: c.ink },
  error: { marginTop: 8, fontFamily: fonts.medium, fontSize: 13, color: "#dc2626" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, paddingBottom: 34, gap: 12 },
  sheetHead: { flexDirection: "row", alignItems: "center" },
  sheetTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, color: c.ink },
  poseBox: { alignItems: "center", backgroundColor: c.tint, borderRadius: 20, paddingVertical: 26, gap: 10 },
  copyPose: { fontFamily: fonts.medium, fontSize: 13, color: c.muted },
  poseEmoji: { fontSize: 88, lineHeight: 104 },
  poseName: { fontFamily: fonts.bold, fontSize: 20, color: c.ink },
  preview: { width: "100%", aspectRatio: 3 / 4, maxHeight: 380, borderRadius: 20, backgroundColor: c.tint },
  poseTag: { position: "absolute", bottom: 10, start: 10, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 },
  poseTagText: { fontFamily: fonts.medium, fontSize: 13, color: colors.white },
  privacy: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: c.muted },
});
