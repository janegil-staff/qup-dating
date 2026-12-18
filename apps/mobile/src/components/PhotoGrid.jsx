// apps/mobile/src/components/PhotoGrid.jsx
// Up to 6 photos. Tap an empty slot to pick a photo (cropped to 3:4), tap a photo to make it the
// main photo or delete it. The first photo is the main photo. New photos are checked automatically: until then (or
// if they break the photo rules) others don't see them, and they show "Being checked" or "Not shown" here.
import { useState } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { pickPhoto, withDetail } from "../lib/pickPhoto";
import { uploadPhoto } from "@qup-dating/shared/api";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { useRealtime } from "../lib/realtime";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";

const MAX = 6;

export function PhotoGrid() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, setMe } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null); // index of the photo whose menu is open
  const [notice, setNotice] = useState(""); // after an upload the check held back
  const photos = me?.photos ?? [];
  const statusOf = (i) => me?.photoStatus?.[i] ?? "ok";

  const run = async (fn) => {
    setError("");
    try {
      const result = await fn();
      setMe(result.user);
      return result;
    } catch (err) {
      setError(withDetail(t(errorKey(err)), err));
    }
  };

  // A moderator allowed or removed a held photo
  useRealtime("profile:changed", () => api.me().then((r) => setMe(r.user)).catch(() => {}));

  const pick = async () => {
    let file;
    try {
      file = await pickPhoto({ allowsEditing: true, aspect: [3, 4] });
    } catch (err) {
      setError(withDetail(t("errors.photoUpload"), { detail: `picker: ${err?.message ?? err}` }));
      return;
    }
    if (!file) return;
    setBusy(true);
    setNotice("");
    const result = await run(() => uploadPhoto(api, file));
    if (result?.check?.status === "rejected") setNotice(t("photos.rejectedText"));
    else if (result?.check?.status === "review") setNotice(t("photos.checkingText"));
    setBusy(false);
  };

  const makeMain = (i) => {
    setSelected(null);
    const order = photos.map((_, k) => k);
    order.splice(0, 0, order.splice(i, 1)[0]);
    run(() => api.orderPhotos(order));
  };
  const remove = (i) => {
    setSelected(null);
    run(() => api.deletePhoto(i));
  };

  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.title}>{t("photos.title")}</Text>
      <View style={styles.grid}>
        {Array.from({ length: MAX }, (_, i) => {
          const url = photos[i];
          if (url)
            return (
              <Pressable key={url} onPress={() => setSelected(i)} style={styles.slot}>
                <Image source={{ uri: url }} style={styles.photo} blurRadius={statusOf(i) === "rejected" ? 18 : 0} />
                {statusOf(i) !== "ok" && (
                  <View style={[styles.held, statusOf(i) === "rejected" && styles.heldRejected]}>
                    <Ionicons name={statusOf(i) === "rejected" ? "eye-off" : "time-outline"} size={22} color={colors.white} />
                    <Text style={styles.heldText}>{statusOf(i) === "rejected" ? t("photos.notShown") : t("photos.checking")}</Text>
                  </View>
                )}
                {i === 0 && (
                  <View style={styles.mainBadge}>
                    <Text style={styles.mainText}>{t("photos.main")}</Text>
                  </View>
                )}
              </Pressable>
            );
          if (i === photos.length && busy)
            return (
              <View key="busy" style={[styles.slot, styles.empty]}>
                <ActivityIndicator color={colors.rose} />
                <Text style={styles.emptyText}>{t("photos.uploading")}</Text>
              </View>
            );
          return (
            <Pressable key={`empty-${i}`} onPress={pick} disabled={busy} style={[styles.slot, styles.empty]} accessibilityLabel={t("photos.add")}>
              <Ionicons name="add-circle" size={30} color={colors.rose} />
              {i === photos.length && <Text style={styles.emptyText}>{t("photos.add")}</Text>}
            </Pressable>
          );
        })}
      </View>
      {!!notice && <Text style={styles.notice}>{notice}</Text>}
      {!!error && <Text style={styles.error}>{error}</Text>}

      <Modal visible={selected !== null} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <Pressable style={styles.backdrop} onPress={() => setSelected(null)}>
          <View style={styles.sheet}>
            {selected > 0 && (
              <Pressable onPress={() => makeMain(selected)} style={styles.sheetRow}>
                <Ionicons name="star-outline" size={22} color={c.ink} />
                <Text style={styles.sheetText}>{t("photos.makeMain")}</Text>
              </Pressable>
            )}
            <Pressable onPress={() => remove(selected)} style={styles.sheetRow}>
              <Ionicons name="trash-outline" size={22} color={colors.danger} />
              <Text style={[styles.sheetText, { color: colors.danger }]}>{t("photos.delete")}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const makeStyles = (c) => ({
  title: { fontFamily: fonts.semibold, fontSize: 14, color: c.muted },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  slot: { width: "31%", aspectRatio: 3 / 4, borderRadius: 16, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  empty: { borderWidth: 2, borderStyle: "dashed", borderColor: c.line, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", gap: 4 },
  emptyText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.rose, textAlign: "center", paddingHorizontal: 4 },
  mainBadge: { position: "absolute", top: 6, start: 6, backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  mainText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 11 },
  error: { color: colors.danger, fontFamily: fonts.medium },
  notice: { backgroundColor: c.tint, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.inkSoft },
  held: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", gap: 4, padding: 6 },
  heldRejected: { backgroundColor: "rgba(127,29,29,0.6)" },
  heldText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 12, textAlign: "center" },
  backdrop: { flex: 1, backgroundColor: "rgba(45,10,36,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 12, paddingBottom: 40 },
  sheetRow: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  sheetText: { fontFamily: fonts.medium, fontSize: 17, color: c.ink },
});
