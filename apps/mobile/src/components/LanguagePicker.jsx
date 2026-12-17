// apps/mobile/src/components/LanguagePicker.jsx
import { useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LANGUAGES } from "@qup-dating/shared/languages";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors } from "../lib/theme";

export function LanguagePicker({ light = false }) {
  const { locale, setLocale, t } = useI18n();
  const { api, me, setMe } = useAuth();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === locale);

  const choose = async (code) => {
    setOpen(false);
    await setLocale(code);
    if (me) api.updateProfile({ locale: code }).then(({ user }) => setMe(user)).catch(() => {});
  };

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[styles.button, light && { borderColor: colors.white, alignSelf: "center" }]}>
        <Text style={[styles.buttonText, light && { color: colors.white }]}>🌐 {current?.name}</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.header}>
            <Text style={styles.title}>{t("settings.language")}</Text>
            <Pressable onPress={() => setOpen(false)}>
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>
          <FlatList
            data={LANGUAGES}
            keyExtractor={(l) => l.code}
            renderItem={({ item }) => (
              <Pressable onPress={() => choose(item.code)} style={styles.row}>
                <Text style={[styles.rowText, item.code === locale && styles.active]}>{item.name}</Text>
                {item.code === locale && <Text style={styles.active}>✓</Text>}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: "flex-start", borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  buttonText: { fontSize: 15, color: colors.text },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  title: { fontSize: 20, fontWeight: "700", color: colors.text },
  close: { fontSize: 22, color: colors.muted, padding: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  rowText: { fontSize: 16, color: colors.text },
  active: { color: colors.brand, fontWeight: "700" },
});
