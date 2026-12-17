// apps/mobile/src/app/forgot-password.jsx
// Sends a reset link by email. The link opens the website, where the new password is chosen.
import { useState } from "react";
import { I18nManager, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { Field, Logo, PrimaryButton } from "../components/ui";
import { withDetail } from "../lib/pickPhoto";

export default function ForgotPassword() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api } = useAuth();
  const params = useLocalSearchParams();
  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(withDetail(t(errorKey(err)), err));
    } finally {
      setBusy(false);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/sign-in"));

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <View pointerEvents="none" style={styles.blob} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={back} hitSlop={12} style={styles.back} accessibilityLabel={t("auth.backToSignIn")}>
            <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={c.ink} />
          </Pressable>

          <Logo size={26} style={{ alignSelf: "center", marginTop: 4 }} />
          <Text style={styles.title}>{t("auth.resetTitle")}</Text>
          <Text style={styles.subtitle}>{t("auth.resetText")}</Text>

          <View style={styles.form}>
            {sent ? (
              <View style={styles.sent} accessibilityLiveRegion="polite">
                <Ionicons name="mail-outline" size={24} color={colors.rose} />
                <Text style={styles.sentText}>{t("auth.linkSent")}</Text>
              </View>
            ) : (
              <>
                <Field
                  icon="mail-outline"
                  placeholder={t("auth.email")}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  autoFocus
                  onSubmitEditing={submit}
                />
                {!!error && (
                  <View style={styles.error}>
                    <Ionicons name="alert-circle" size={18} color={c.errorInk} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}
                <PrimaryButton label={t("auth.sendLink")} onPress={submit} disabled={busy || !email.trim()} style={{ marginTop: 8 }} />
              </>
            )}
          </View>

          <Pressable onPress={back} hitSlop={8}>
            <Text style={styles.link}>{t("auth.backToSignIn")}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  blob: { position: "absolute", bottom: -160, left: -80, right: -80, height: 300, borderRadius: 300, backgroundColor: c.glow, opacity: 0.7 },
  content: { padding: 24, paddingBottom: 40, gap: 6 },
  back: { alignSelf: "flex-start", padding: 4, marginBottom: 8 },
  title: { fontFamily: fonts.bold, fontSize: 30, color: c.ink, textAlign: "center", marginTop: 22 },
  subtitle: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: c.muted, textAlign: "center", marginTop: 4 },
  form: { gap: 14, marginTop: 28 },
  sent: { flexDirection: "row", gap: 12, backgroundColor: c.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.line },
  sentText: { flex: 1, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: c.ink, textAlign: I18nManager.isRTL ? "right" : "left" },
  error: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: c.errorBg, borderRadius: 12, padding: 12 },
  errorText: { flex: 1, color: c.errorInk, fontFamily: fonts.medium, fontSize: 14 },
  link: { color: colors.rose, fontFamily: fonts.semibold, fontSize: 15, textAlign: "center", marginTop: 22 },
});
