// apps/mobile/src/components/PhotoGrid.jsx
// Up to 6 photos. Tap an empty slot to pick a photo (cropped to 3:4), tap a photo to make it the
// main photo or delete it. The first photo is the main photo.
import { useState } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { uploadPhoto } from "@qup-dating/shared/api";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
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
  const photos = me?.photos ?? [];

  const run = async (fn) => {
    setError("");
    try {
      const { user } = await fn();
      setMe(user);
    } catch (err) {
      setError(t(errorKey(err)));
    }
  };

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    // The web build gets a real File; iOS/Android send the file by its uri
    const file =
      Platform.OS === "web" && asset.file
        ? asset.file
        : { uri: asset.uri, name: asset.fileName ?? "photo.jpg", type: asset.mimeType ?? "image/jpeg" };
    setBusy(true);
    await run(() => uploadPhoto(api, file));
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
                <Image source={{ uri: url }} style={styles.photo} />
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
  backdrop: { flex: 1, backgroundColor: "rgba(45,10,36,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 12, paddingBottom: 40 },
  sheetRow: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  sheetText: { fontFamily: fonts.medium, fontSize: 17, color: c.ink },
});
