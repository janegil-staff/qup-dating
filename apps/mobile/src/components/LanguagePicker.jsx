// apps/mobile/src/components/LanguagePicker.jsx
import { useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LANGUAGES } from "@qup-dating/shared/languages";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";

// Each language is shown in its own script (日本語, العربية …)
export function LanguagePicker({ light = false, compact = false }) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { locale, setLocale, t } = useI18n();
  const { api, me, setMe } = useAuth();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === locale);
  const tint = light ? colors.white : c.ink;

  const choose = async (code) => {
    setOpen(false);
    await setLocale(code);
    if (me) api.updateProfile({ locale: code }).then(({ user }) => setMe(user)).catch(() => {});
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.button, compact && styles.compact, light ? styles.light : styles.dark]}
        accessibilityLabel={t("settings.language")}
      >
        <Ionicons name="globe-outline" size={compact ? 16 : 18} color={tint} />
        <Text style={[styles.buttonText, compact && { fontSize: 14 }, { color: tint }]}>{current?.name}</Text>
        <Ionicons name="chevron-down" size={14} color={tint} />
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.tint }}>
          <View style={styles.header}>
            <Text style={styles.title}>{t("settings.language")}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <Ionicons name="close" size={26} color={c.muted} />
            </Pressable>
          </View>
          <FlatList
            data={LANGUAGES}
            keyExtractor={(l) => l.code}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
            renderItem={({ item }) => {
              const active = item.code === locale;
              return (
                <Pressable onPress={() => choose(item.code)} style={[styles.row, active && styles.rowActive]}>
                  <Text style={[styles.rowText, active && { color: colors.rose, fontFamily: fonts.semibold }]}>{item.name}</Text>
                  {active && <Ionicons name="checkmark-circle" size={22} color={colors.rose} />}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const makeStyles = (c) => ({
  button: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, alignSelf: "flex-start" },
  compact: { paddingHorizontal: 10, paddingVertical: 6, alignSelf: "auto" },
  light: { backgroundColor: "rgba(255,255,255,0.18)", borderWidth: 1, borderColor: "rgba(255,255,255,0.5)" },
  dark: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  buttonText: { fontSize: 15, fontFamily: fonts.medium },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 20 },
  title: { fontSize: 24, fontFamily: fonts.bold, color: c.ink },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderRadius: 14, marginBottom: 4 },
  rowActive: { backgroundColor: c.surface },
  rowText: { fontSize: 17, fontFamily: fonts.regular, color: c.ink },
});
