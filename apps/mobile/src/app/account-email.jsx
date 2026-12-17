// apps/mobile/src/app/account-email.jsx
// Change the email: the new address gets a 6-digit code, and takes over once it's typed in.
import { useState } from "react";
import { I18nManager, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { Field, PrimaryButton } from "../components/ui";
import { makeStyles as baseStyles } from "../components/accountStyles";

export default function AccountEmail() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, setMe } = useAuth();
  const hasPassword = me?.hasPassword !== false;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sentTo, setSentTo] = useState(null);
  const [code, setCode] = useState("");
  const [done, setDone] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));
  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(t(errorKey(err)));
    }
    setBusy(false);
  };

  const send = () =>
    run(async () => {
      await api.changeEmail(email, hasPassword ? password : undefined);
      setSentTo(email.trim().toLowerCase());
    });
  const confirm = (value = code) =>
    run(async () => {
      const { user } = await api.confirmEmailChange(value);
      setMe(user);
      setDone(user.email);
    });

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={back} hitSlop={12} style={styles.back} accessibilityLabel={t("account.cancel")}>
            <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={c.ink} />
          </Pressable>
          <View style={styles.icon}>
            <Ionicons name="mail-outline" size={28} color={colors.rose} />
          </View>
          <Text style={styles.title}>{t("settings.changeEmail")}</Text>
          {!done && !sentTo && <Text style={styles.text}>{me?.email}</Text>}

          <View style={styles.form}>
            {done ? (
              <>
                <View style={styles.success} accessibilityLiveRegion="polite">
                  <Ionicons name="checkmark-circle" size={22} color={c.dark ? "#6ee7b7" : "#047857"} />
                  <Text style={styles.successText}>{t("settings.emailChanged", { email: done })}</Text>
                </View>
                <PrimaryButton label={t("date.done")} onPress={back} arrow={false} />
              </>
            ) : sentTo ? (
              <>
                <Text style={styles.text}>{t("settings.emailCodeSent", { email: sentTo })}</Text>
                <TextInput
                  value={code}
                  onChangeText={(v) => {
                    const digits = v.replace(/\D/g, "").slice(0, 6);
                    setCode(digits);
                    if (digits.length === 6) confirm(digits);
                  }}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  placeholder="••••••"
                  placeholderTextColor={c.muted}
                  accessibilityLabel={t("confirm.code")}
                  keyboardAppearance={c.dark ? "dark" : "light"}
                  style={styles.code}
                />
                {!!error && <ErrorBox styles={styles} c={c} error={error} />}
                <PrimaryButton label={t("confirm.submit")} onPress={() => confirm()} disabled={busy || code.length !== 6} arrow={false} />
              </>
            ) : (
              <>
                <Field icon="mail-outline" placeholder={t("settings.newEmail")} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
                {hasPassword && <Field icon="lock-closed-outline" secure placeholder={t("account.confirmPassword")} value={password} onChangeText={setPassword} autoComplete="current-password" />}
                {!!error && <ErrorBox styles={styles} c={c} error={error} />}
                <PrimaryButton label={t("settings.sendCode")} onPress={send} disabled={busy || !email.includes("@") || (hasPassword && !password)} arrow={false} style={{ marginTop: 6 }} />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ErrorBox({ styles, c, error }) {
  return (
    <View style={styles.error}>
      <Ionicons name="alert-circle" size={18} color={c.errorInk} />
      <Text style={styles.errorText}>{error}</Text>
    </View>
  );
}

const makeStyles = (c) => ({
  ...baseStyles(c),
  code: {
    alignSelf: "center",
    width: 220,
    textAlign: "center",
    fontFamily: fonts.semibold,
    fontSize: 30,
    letterSpacing: 10,
    color: c.ink,
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: colors.rose,
    borderRadius: 16,
    paddingVertical: 12,
  },
});
