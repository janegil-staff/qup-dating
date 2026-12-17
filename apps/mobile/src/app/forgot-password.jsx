// apps/mobile/src/app/forgot-password.jsx
// Sends a reset link by email. The link opens the website, where the new password is chosen.
import { useState } from "react";
import { I18nManager, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { Field, Logo, PrimaryButton } from "../components/ui";

export default function ForgotPassword() {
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
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/sign-in"));

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.blob} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={back} hitSlop={12} style={styles.back} accessibilityLabel={t("auth.backToSignIn")}>
            <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={colors.plum} />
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
                    <Ionicons name="alert-circle" size={18} color={colors.danger} />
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.blush },
  blob: { position: "absolute", bottom: -160, left: -80, right: -80, height: 300, borderRadius: 300, backgroundColor: colors.petal, opacity: 0.7 },
  content: { padding: 24, paddingBottom: 40, gap: 6 },
  back: { alignSelf: "flex-start", padding: 4, marginBottom: 8 },
  title: { fontFamily: fonts.bold, fontSize: 30, color: colors.plum, textAlign: "center", marginTop: 22 },
  subtitle: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.muted, textAlign: "center", marginTop: 4 },
  form: { gap: 14, marginTop: 28 },
  sent: { flexDirection: "row", gap: 12, backgroundColor: colors.white, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.petal },
  sentText: { flex: 1, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.plum, textAlign: I18nManager.isRTL ? "right" : "left" },
  error: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: "#fdecec", borderRadius: 12, padding: 12 },
  errorText: { flex: 1, color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  link: { color: colors.rose, fontFamily: fonts.semibold, fontSize: 15, textAlign: "center", marginTop: 22 },
});
