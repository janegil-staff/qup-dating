// apps/mobile/src/app/sign-in.jsx
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors } from "../lib/theme";
import { LanguagePicker } from "../components/LanguagePicker";

export default function SignIn() {
  const { t, locale } = useI18n();
  const { api, signIn } = useAuth();
  const [signUp, setSignUp] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", birthDate: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = signUp ? await api.register({ ...form, locale }) : await api.login({ email: form.email, password: form.password });
      await signIn(res);
      router.replace("/discover");
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.logo}>♥ Qup Dating</Text>
          <Text style={styles.tagline}>{t("app.tagline")}</Text>

          <View style={styles.card}>
            <Text style={styles.title}>{t(signUp ? "auth.signUp" : "auth.signIn")}</Text>
            {signUp && <Input label={t("auth.name")} value={form.name} onChangeText={set("name")} autoComplete="given-name" />}
            <Input label={t("auth.email")} value={form.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Input label={t("auth.password")} value={form.password} onChangeText={set("password")} secureTextEntry autoComplete={signUp ? "new-password" : "current-password"} />
            {signUp && (
              <Input label={t("auth.birthDate")} value={form.birthDate} onChangeText={set("birthDate")} placeholder="1995-04-23" keyboardType="numbers-and-punctuation" />
            )}
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable onPress={submit} disabled={busy} style={[styles.primary, busy && { opacity: 0.6 }]}>
              <Text style={styles.primaryText}>{t(signUp ? "auth.signUp" : "auth.signIn")}</Text>
            </Pressable>
            <Pressable onPress={() => { setSignUp(!signUp); setError(""); }}>
              <Text style={styles.link}>{t(signUp ? "auth.haveAccount" : "auth.noAccount")}</Text>
            </Pressable>
          </View>

          <LanguagePicker light />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Input({ label, ...props }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.muted} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.brand },
  content: { padding: 20, gap: 16, flexGrow: 1, justifyContent: "center" },
  logo: { fontSize: 28, fontWeight: "800", color: colors.white, textAlign: "center" },
  tagline: { fontSize: 16, color: colors.white, textAlign: "center", opacity: 0.9 },
  card: { backgroundColor: colors.white, borderRadius: 24, padding: 20, gap: 14 },
  title: { fontSize: 22, fontWeight: "700", color: colors.text },
  label: { fontSize: 13, fontWeight: "600", color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.text },
  error: { color: colors.danger, backgroundColor: "#fef2f2", padding: 10, borderRadius: 10 },
  primary: { backgroundColor: colors.brand, borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  primaryText: { color: colors.white, fontWeight: "700", fontSize: 16 },
  link: { color: colors.brandDark, textAlign: "center" },
});
