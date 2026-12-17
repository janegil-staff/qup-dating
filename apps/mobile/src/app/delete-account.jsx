// apps/mobile/src/app/delete-account.jsx
// Delete account (required by the App Store and Google Play). Asks for the password once more.
import { useState } from "react";
import { I18nManager, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { Field } from "../components/ui";
import { useColors, useStyles } from "../lib/themeMode";

export default function DeleteAccount() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, signOut } = useAuth();
  const hasPassword = me?.hasPassword !== false; // accounts made with Google/Apple have none
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await api.deleteAccount(hasPassword ? password : undefined);
      await signOut();
      router.replace("/welcome");
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={back} hitSlop={12} style={styles.back} accessibilityLabel={t("account.cancel")}>
            <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={c.ink} />
          </Pressable>

          <View style={styles.icon}>
            <Ionicons name="trash-outline" size={30} color={colors.danger} />
          </View>
          <Text style={styles.title}>{t("account.deleteTitle")}</Text>
          <Text style={styles.text}>{t("account.deleteText")}</Text>

          <View style={styles.form}>
            {hasPassword && (
              <Field icon="lock-closed-outline" secure placeholder={t("account.confirmPassword")} value={password} onChangeText={setPassword} autoComplete="current-password" />
            )}
            {!!error && (
              <View style={styles.error}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
            <Pressable
              onPress={submit}
              disabled={busy || (hasPassword && !password)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.danger, (busy || (hasPassword && !password)) && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.dangerText}>{t("account.deleteForever")}</Text>
            </Pressable>
            <Pressable onPress={back} hitSlop={8} accessibilityRole="button">
              <Text style={styles.cancel}>{t("account.cancel")}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  content: { padding: 24, paddingBottom: 40, gap: 6 },
  back: { alignSelf: "flex-start", padding: 4, marginBottom: 8 },
  icon: { alignSelf: "center", width: 64, height: 64, borderRadius: 32, backgroundColor: "#fdecec", alignItems: "center", justifyContent: "center", marginTop: 12 },
  title: { fontFamily: fonts.bold, fontSize: 28, color: c.ink, textAlign: "center", marginTop: 18 },
  text: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: c.muted, textAlign: "center", marginTop: 6 },
  form: { gap: 14, marginTop: 28 },
  error: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: "#fdecec", borderRadius: 12, padding: 12 },
  errorText: { flex: 1, color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  danger: { backgroundColor: colors.danger, borderRadius: 999, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  dangerText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 17 },
  cancel: { color: c.muted, fontFamily: fonts.medium, fontSize: 15, textAlign: "center", paddingVertical: 8 },
});
