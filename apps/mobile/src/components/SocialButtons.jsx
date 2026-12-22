// apps/mobile/src/components/SocialButtons.jsx
// "Sign in with Apple" (iPhone, Apple's own button, as App Review expects) and "Continue with Google".
// Both use their makers' dark style in the dark theme: Apple's white button, Google's dark one.
// onAvailable(true/false) says whether there are any buttons.
// onToken({ provider, idToken, name }) gets what the API needs; nothing shows when neither is available.
import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useI18n } from "../lib/i18n";
import { colors, fonts } from "../lib/theme";
import { useColors } from "../lib/themeMode";
import { appleAvailable, appleToken, googleAvailable, googleToken } from "../lib/socialSignIn";
import { withDetail } from "../lib/pickPhoto";

export function SocialButtons({ signUp, onToken, onError, onAvailable, disabled }) {
  const { t } = useI18n();
  const c = useColors();
  const [apple, setApple] = useState(false);
  const google = googleAvailable();

  useEffect(() => {
    appleAvailable().then(setApple);
  }, []);
  useEffect(() => {
    onAvailable?.(apple || google);
  }, [apple, google, onAvailable]);

  const run = async (provider, get) => {
    try {
      const result = await get();
      if (result) onToken({ provider, ...result });
    } catch (err) {
      // Google/Apple itself failed (not our API). Development builds show why.
      console.warn(`${provider} sign-in failed:`, err?.code ?? "", err?.message ?? err);
      onError(withDetail(t("errors.socialFailed"), { detail: `${provider}: ${[err?.code, err?.message].filter(Boolean).join(" ") || String(err)}` }));
    }
  };

  if (!apple && !google) return null;
  const Apple = apple ? require("expo-apple-authentication") : null;

  return (
    <View style={styles.box}>
      {apple && (
        <Apple.AppleAuthenticationButton
          buttonType={signUp ? Apple.AppleAuthenticationButtonType.SIGN_UP : Apple.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={c.dark ? Apple.AppleAuthenticationButtonStyle.WHITE : Apple.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={999}
          style={[styles.apple, disabled && { opacity: 0.6 }]}
          onPress={() => !disabled && run("apple", appleToken)}
        />
      )}
      {google && (
        <Pressable
          onPress={() => run("google", googleToken)}
          disabled={disabled}
          accessibilityRole="button"
          style={({ pressed }) => [styles.google, c.dark && styles.googleDark, (pressed || disabled) && { opacity: 0.75 }]}
        >
          <Image source={require("../../assets/google-g.png")} style={styles.g} />
          <Text style={[styles.googleText, c.dark && { color: "#e3e3e3" }]}>{t("auth.continueGoogle")}</Text>
        </Pressable>
      )}
      <View style={styles.orRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.rule, { backgroundColor: c.line }]} />
        <Text style={[styles.or, { color: c.muted }]}>{t("auth.orEmail")}</Text>
        <View style={[styles.rule, { backgroundColor: c.line }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  apple: { height: 50, width: "100%" },
  google: { height: 50, borderRadius: 999, backgroundColor: colors.white, borderWidth: 1, borderColor: "#dadce0", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  // Google's own dark button colours
  googleDark: { backgroundColor: "#131314", borderColor: "#8e918f" },
  g: { width: 20, height: 20 },
  googleText: { fontFamily: fonts.semibold, fontSize: 16, color: "#1f1f1f" },
  orRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  rule: { flex: 1, height: 1, backgroundColor: "rgba(43,10,31,0.15)" },
  or: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
});
