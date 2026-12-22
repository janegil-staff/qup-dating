// apps/mobile/src/app/sign-in.jsx
// Sign in, or create an account with ?mode=signUp. Follows the theme (dark by default).
import { useState } from "react";
import {
  I18nManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { Field, Logo, PrimaryButton } from "../components/ui";
import { Agreement } from "../components/LegalLinks";
import { SocialButtons } from "../components/SocialButtons";
import { BirthDateField } from "../components/BirthDateField";
import { GenderPicker } from "../components/GenderPicker";
import { googleAvailable } from "../lib/socialSignIn";
import { withDetail } from "../lib/pickPhoto";

/** Into the app, with welcome and sign-in cleared away so back (or a swipe) can't return to them. */
// New accounts start with the guided setup
function goToApp(user) {
  if (router.canDismiss()) router.dismissAll();
  router.replace(user?.onboarded === false ? "/onboarding" : "/discover");
}

export default function SignIn() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { t, locale } = useI18n();
  const { api, signIn } = useAuth();
  const params = useLocalSearchParams();
  const [signUp, setSignUp] = useState(params.mode === "signUp");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    birthDate: "",
    gender: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const [finishing, setFinishing] = useState(null); // { provider, signupToken, name, email } after Google/Apple, for a new account
  const [emailOpen, setEmailOpen] = useState(false);
  const [hasSocial, setHasSocial] = useState(googleAvailable); // known at once for Google, a moment later for Apple
  // Creating an account: the email form waits behind a button, so nobody thinks Apple or Google needs it filled in
  const showEmail = !signUp || !hasSocial || emailOpen;
  const viaApple = finishing?.provider === "apple"; // Apple already gave us the name and email: never ask again (guideline 4)

  const social = async (input) => {
    setBusy(true);
    setError("");
    try {
      const res = await api.social(input);
      if (res.needsProfile) {
        setFinishing({ ...res, provider: input.provider });
        setForm((f) => ({ ...f, name: res.name || f.name }));
      } else {
        await signIn(res);
        goToApp(res.user);
      }
    } catch (err) {
      // Our API said no. Development builds show the status: 503 = client IDs not set on the API, 401 = token refused.
      setError(withDetail(t(errorKey(err)), { detail: `${input.provider} → API ${err?.status ?? "?"} ${err?.code ?? err?.message ?? ""}` }));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api.socialComplete({
        signupToken: finishing.signupToken,
        name: (viaApple ? finishing.name : form.name) || undefined,
        birthDate: form.birthDate,
        gender: form.gender || undefined,
        locale,
      });
      await signIn(res);
      goToApp(res.user);
    } catch (err) {
      setError(withDetail(t(errorKey(err)), err)); // development builds also show where it tried
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = signUp
        ? await api.register({ ...form, gender: form.gender || undefined, locale })
        : await api.login({ email: form.email, password: form.password });
      await signIn(res);
      goToApp(res.user);
    } catch (err) {
      setError(withDetail(t(errorKey(err)), err)); // development builds also show where it tried
    } finally {
      setBusy(false);
    }
  };

  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/welcome");

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <View pointerEvents="none" style={styles.blob} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable onPress={back} hitSlop={12} style={styles.back}>
            <Ionicons
              name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"}
              size={26}
              color={c.ink}
            />
          </Pressable>

          <Logo size={26} style={{ alignSelf: "center", marginTop: 4 }} />
          <Text style={styles.title}>
            {t(
              finishing
                ? "auth.finishTitle"
                : signUp
                  ? "auth.signUp"
                  : "auth.signIn",
            )}
          </Text>
          <Text style={styles.subtitle}>
            {viaApple ? t("errors.mustBe18") : finishing ? t("auth.finishText") : t("app.tagline")}
          </Text>

          {finishing ? (
            <View style={styles.form}>
              {!viaApple && (
                <>
                  <Text style={styles.email}>{finishing.email}</Text>
                  <Field
                    icon="person-outline"
                    placeholder={t("auth.name")}
                    value={form.name}
                    onChangeText={set("name")}
                    autoComplete="given-name"
                  />
                </>
              )}
              <BirthDateField
                placeholder={t("auth.birthDate")}
                value={form.birthDate}
                onChange={set("birthDate")}
              />
              <GenderPicker value={form.gender} onChange={set("gender")} />
              {!!error && (
                <View style={styles.error}>
                  <Ionicons
                    name="alert-circle"
                    size={18}
                    color={c.errorInk}
                  />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}
              <Agreement />
              <PrimaryButton
                label={t("auth.finish")}
                onPress={finish}
                disabled={busy}
                style={{ marginTop: 8 }}
              />
              <Pressable
                onPress={() => (setFinishing(null), setError(""))}
                hitSlop={8}
              >
                <Text style={styles.switch}>{t("auth.backToSignIn")}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.form}>
                <SocialButtons
                  signUp={signUp}
                  onToken={social}
                  onError={setError}
                  onAvailable={setHasSocial}
                  disabled={busy}
                />
                {showEmail ? (
                  <>
                    {signUp && (
                      <Field
                        icon="person-outline"
                        placeholder={t("auth.name")}
                        value={form.name}
                        onChangeText={set("name")}
                        autoComplete="given-name"
                      />
                    )}
                    <Field
                      icon="mail-outline"
                      placeholder={t("auth.email")}
                      value={form.email}
                      onChangeText={set("email")}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                    />
                    <Field
                      icon="lock-closed-outline"
                      secure
                      placeholder={t("auth.password")}
                      value={form.password}
                      onChangeText={set("password")}
                      autoComplete={signUp ? "new-password" : "current-password"}
                    />
                    {!signUp && (
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: "/forgot-password",
                            params: { email: form.email },
                          })
                        }
                        hitSlop={8}
                        style={styles.forgot}
                      >
                        <Text style={styles.forgotText}>{t("auth.forgot")}</Text>
                      </Pressable>
                    )}
                    {signUp && (
                      <BirthDateField
                        placeholder={t("auth.birthDate")}
                        value={form.birthDate}
                        onChange={set("birthDate")}
                      />
                    )}
                    {signUp && <GenderPicker value={form.gender} onChange={set("gender")} />}
                    {!!error && (
                      <View style={styles.error}>
                        <Ionicons
                          name="alert-circle"
                          size={18}
                          color={c.errorInk}
                        />
                        <Text style={styles.errorText}>{error}</Text>
                      </View>
                    )}
                    {signUp && <Agreement />}
                    <PrimaryButton
                      label={t(signUp ? "auth.signUp" : "auth.signIn")}
                      onPress={submit}
                      disabled={busy}
                      style={{ marginTop: 8 }}
                    />
                  </>
                ) : (
                  <>
                    {!!error && (
                      <View style={styles.error}>
                        <Ionicons
                          name="alert-circle"
                          size={18}
                          color={c.errorInk}
                        />
                        <Text style={styles.errorText}>{error}</Text>
                      </View>
                    )}
                    <Pressable
                      onPress={() => setEmailOpen(true)}
                      disabled={busy}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.emailButton, pressed && { opacity: 0.75 }]}
                    >
                      <Ionicons name="mail-outline" size={20} color={c.ink} />
                      <Text style={styles.emailButtonText}>{t("auth.email")}</Text>
                    </Pressable>
                  </>
                )}
              </View>

              <Pressable
                onPress={() => {
                  setSignUp(!signUp);
                  setError("");
                }}
                hitSlop={8}
              >
                <Text style={styles.switch}>
                  {t(signUp ? "auth.haveAccount" : "auth.noAccount")}
                </Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  blob: {
    position: "absolute",
    bottom: -160,
    left: -80,
    right: -80,
    height: 300,
    borderRadius: 300,
    backgroundColor: c.glow,
    opacity: 0.7,
  },
  content: { padding: 24, paddingBottom: 40, gap: 6 },
  back: { alignSelf: "flex-start", padding: 4, marginBottom: 8 },
  title: {
    fontFamily: fonts.bold,
    fontSize: 30,
    color: c.ink,
    textAlign: "center",
    marginTop: 22,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 16,
    color: c.muted,
    textAlign: "center",
    marginTop: 4,
  },
  form: { gap: 14, marginTop: 28 },
  error: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    backgroundColor: c.errorBg,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    flex: 1,
    color: c.errorInk,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  forgot: { alignSelf: "flex-end", marginTop: -4 },
  email: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: c.muted,
    textAlign: "center",
    marginTop: -14,
  },
  emailButton: {
    height: 50,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  emailButtonText: { fontFamily: fonts.semibold, fontSize: 16, color: c.ink },
  forgotText: { color: c.muted, fontFamily: fonts.medium, fontSize: 14 },
  switch: {
    color: colors.rose,
    fontFamily: fonts.semibold,
    fontSize: 15,
    textAlign: "center",
    marginTop: 22,
  },
});
