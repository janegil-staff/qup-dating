// apps/mobile/src/components/GifPicker.jsx
// GIF search in a sheet. Trending first; search as you type. GIFs come from KLIPY.
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Modal, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";

export function GifPicker({ visible, onPick, onClose }) {
  const t = useT();
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { api } = useAuth();
  const [q, setQ] = useState("");
  const [gifs, setGifs] = useState(null);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    setGifs(null);
    const timer = setTimeout(() => {
      api
        .gifs(q.trim())
        .then((r) => live && setGifs(r.gifs))
        .catch(() => live && setGifs([]));
    }, q ? 350 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [api, q, visible]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.bar}>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={c.muted} />
            <TextInput value={q} onChangeText={setQ} autoFocus placeholder={t("chat.searchGifs")} placeholderTextColor={c.muted} style={styles.input} returnKeyType="search" />
          </View>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t("swipe.close")}>
            <Ionicons name="close" size={26} color={c.ink} />
          </Pressable>
        </View>
        {!gifs ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.rose} />
        ) : (
          <FlatList
            data={gifs}
            keyExtractor={(g) => g.id}
            numColumns={3}
            contentContainerStyle={{ padding: 6 }}
            ListEmptyComponent={<Text style={styles.empty}>{t("chat.noGifs")}</Text>}
            renderItem={({ item }) => (
              <Pressable onPress={() => onPick(item)} style={styles.cell}>
                <Image source={{ uri: item.preview.url }} style={styles.gif} />
              </Pressable>
            )}
            ListFooterComponent={<Text style={styles.credit}>KLIPY</Text>}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  bar: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.surface, borderRadius: 999, paddingHorizontal: 14, borderWidth: 1, borderColor: c.line },
  input: { flex: 1, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 16, color: c.ink },
  cell: { flex: 1 / 3, aspectRatio: 1, padding: 3 },
  gif: { flex: 1, borderRadius: 12, backgroundColor: c.surface2 },
  empty: { textAlign: "center", marginTop: 40, fontFamily: fonts.regular, color: c.muted },
  credit: { textAlign: "right", padding: 10, fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, color: c.muted },
});
