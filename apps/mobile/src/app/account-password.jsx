// apps/mobile/src/app/account-password.jsx
// Change the password (or set one, for accounts made with Google/Apple). Other devices are signed out;
// this one gets a new session.
import { useState } from "react";
import { I18nManager, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { Field, PrimaryButton } from "../components/ui";
import { makeStyles } from "../components/accountStyles";

export default function AccountPassword() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, signIn } = useAuth();
  const hasPassword = me?.hasPassword !== false;
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await signIn(await api.changePassword(hasPassword ? current : undefined, next)); // the old session no longer works
      setDone(true);
    } catch (err) {
      setError(t(errorKey(err)));
    }
    setBusy(false);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={back} hitSlop={12} style={styles.back} accessibilityLabel={t("account.cancel")}>
            <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={c.ink} />
          </Pressable>
          <View style={styles.icon}>
            <Ionicons name="lock-closed-outline" size={28} color={colors.rose} />
          </View>
          <Text style={styles.title}>{t(hasPassword ? "settings.changePassword" : "settings.setPassword")}</Text>

          {done ? (
            <View style={styles.form}>
              <View style={styles.success} accessibilityLiveRegion="polite">
                <Ionicons name="checkmark-circle" size={22} color={c.dark ? "#6ee7b7" : "#047857"} />
                <Text style={styles.successText}>{t("settings.passwordChanged")}</Text>
              </View>
              <PrimaryButton label={t("date.done")} onPress={back} arrow={false} />
            </View>
          ) : (
            <View style={styles.form}>
              {hasPassword && (
                <Field icon="lock-closed-outline" secure placeholder={t("settings.currentPassword")} value={current} onChangeText={setCurrent} autoComplete="current-password" />
              )}
              <Field icon="key-outline" secure placeholder={t("auth.newPassword")} value={next} onChangeText={setNext} autoComplete="new-password" />
              {!!error && (
                <View style={styles.error}>
                  <Ionicons name="alert-circle" size={18} color={c.errorInk} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}
              <PrimaryButton label={t("profile.save")} onPress={submit} disabled={busy || next.length < 8 || (hasPassword && !current)} arrow={false} style={{ marginTop: 6 }} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
