// apps/mobile/src/app/confirm-email.jsx
// Confirming the email (optional; earns the "Email confirmed" badge), opened from the profile. Sends a fresh code
// when it opens. Six boxes on top of one real input, so typing, pasting and iOS's code suggestion from Mail all
// work. Sends by itself at six digits.
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { Logo, PrimaryButton } from "../components/ui";
import { withDetail } from "../lib/pickPhoto";

const LENGTH = 6;
const RESEND_WAIT = 60; // seconds before another code can be asked for

export default function ConfirmEmail() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, setMe, ready } = useAuth();
  const input = useRef(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_WAIT);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    if (me?.emailVerified === false) api.resendCode().catch(() => {}); // a fresh code each time this opens
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (ready && !me) return <Redirect href="/welcome" />;
  if (me && me.emailVerified !== false && !busy) return <Redirect href="/profile" />;

  const submit = async (value = code) => {
    if (value.length !== LENGTH || busy) return;
    setBusy(true);
    setError("");
    setNote("");
    try {
      const { user } = await api.verifyEmail(value);
      setMe(user);
      back();
    } catch (err) {
      setError(withDetail(t(errorKey(err)), err));
      setCode("");
      setBusy(false);
      input.current?.focus();
    }
  };

  const change = (text) => {
    const digits = text.replace(/\D/g, "").slice(0, LENGTH);
    setCode(digits);
    if (error) setError("");
    if (digits.length === LENGTH) submit(digits);
  };

  const resend = async () => {
    setWait(RESEND_WAIT);
    setError("");
    await api.resendCode().catch(() => {});
    setNote(t("confirm.resent"));
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <View pointerEvents="none" style={styles.blob} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Logo size={26} style={{ alignSelf: "center", marginTop: 12 }} />
          <View style={styles.icon}>
            <Ionicons name="mail-unread-outline" size={30} color={colors.rose} />
          </View>
          <Text style={styles.title}>{t("confirm.title")}</Text>
          <Text style={styles.subtitle}>{t("confirm.lead")}</Text>
          {!!me?.email && (
            <Text style={styles.email} numberOfLines={1}>
              {t("confirm.sentTo", { email: me.email })}
            </Text>
          )}

          <Pressable onPress={() => input.current?.focus()} style={styles.boxes} accessible={false}>
            {Array.from({ length: LENGTH }, (_, i) => {
              const active = focused && !busy && i === Math.min(code.length, LENGTH - 1);
              return (
                <View key={i} style={[styles.box, code[i] && styles.boxFilled, active && styles.boxActive, !!error && styles.boxError]}>
                  {code[i] ? <Text style={styles.digit}>{code[i]}</Text> : active ? <View style={styles.caret} /> : null}
                </View>
              );
            })}
            <TextInput
              ref={input}
              value={code}
              onChangeText={change}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={LENGTH}
              autoFocus
              editable={!busy}
              caretHidden
              accessibilityLabel={t("confirm.code")}
              style={styles.hiddenInput}
            />
          </Pressable>

          {!!error && (
            <View style={styles.error}>
              <Ionicons name="alert-circle" size={18} color={c.errorInk} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
          {!!note && !error && (
            <Text style={styles.note} accessibilityLiveRegion="polite">
              {note}
            </Text>
          )}

          <PrimaryButton label={t("confirm.submit")} onPress={() => submit()} disabled={busy || code.length !== LENGTH} style={{ marginTop: 18 }} />

          <Pressable onPress={resend} disabled={wait > 0} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.link, wait > 0 && { color: c.muted }]}>
              {wait > 0 ? t("confirm.resendIn", { seconds: wait }) : t("confirm.resend")}
            </Text>
          </Pressable>
          <Text style={styles.spam}>{t("confirm.spam")}</Text>
          <Pressable onPress={back} hitSlop={8} accessibilityRole="button">
            <Text style={styles.other}>{t("confirm.later")}</Text>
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
  icon: { alignSelf: "center", width: 64, height: 64, borderRadius: 32, backgroundColor: c.dark ? c.tint : colors.petal, alignItems: "center", justifyContent: "center", marginTop: 26 },
  title: { fontFamily: fonts.bold, fontSize: 28, color: c.ink, textAlign: "center", marginTop: 14 },
  subtitle: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: c.muted, textAlign: "center", marginTop: 4 },
  email: { fontFamily: fonts.medium, fontSize: 14, color: c.inkSoft, textAlign: "center", marginTop: 8 },
  boxes: { flexDirection: "row", gap: 8, marginTop: 26, direction: "ltr" },
  box: { flex: 1, aspectRatio: 4 / 5, borderRadius: 16, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
  boxFilled: { borderColor: "rgba(236,28,92,0.45)" },
  boxActive: { borderColor: colors.rose },
  boxError: { borderColor: c.errorInk },
  digit: { fontFamily: fonts.semibold, fontSize: 28, color: c.ink },
  caret: { width: 2, height: 28, borderRadius: 1, backgroundColor: colors.rose },
  hiddenInput: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: 0.02, color: "transparent", fontSize: 1 },
  error: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: c.errorBg, borderRadius: 12, padding: 12, marginTop: 14 },
  errorText: { flex: 1, color: c.errorInk, fontFamily: fonts.medium, fontSize: 14 },
  note: { fontFamily: fonts.medium, fontSize: 14, color: c.inkSoft, textAlign: "center", marginTop: 14 },
  link: { color: colors.rose, fontFamily: fonts.semibold, fontSize: 15, textAlign: "center", marginTop: 22 },
  spam: { fontFamily: fonts.regular, fontSize: 14, color: c.muted, textAlign: "center", marginTop: 8 },
  other: { fontFamily: fonts.medium, fontSize: 14, color: c.muted, textAlign: "center", marginTop: 14, textDecorationLine: "underline" },
});
