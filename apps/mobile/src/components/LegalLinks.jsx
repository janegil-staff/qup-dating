// apps/mobile/src/components/LegalLinks.jsx
// Terms of use and privacy policy live on the website; these open them in the browser.
import { Linking, StyleSheet, Text, View } from "react-native";
import { withSlots } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { WEB_URL } from "../lib/config";
import { colors, fonts } from "../lib/theme";
import { useStyles } from "../lib/themeMode";

const open = (page) => Linking.openURL(`${WEB_URL}/${page}`);

/** "By creating an account, you agree to the Terms of use and the Privacy policy." On the sign-up screen, which is always light. */
export function Agreement() {
  const t = useT();
  return (
    <Text style={light.agree}>
      {withSlots(t, "legal.agree", ["terms", "privacy"]).map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <Text key={i} style={light.inlineLink} onPress={() => open(part.slot)} accessibilityRole="link">
            {t(`legal.${part.slot}`)}
          </Text>
        )
      )}
    </Text>
  );
}

/** Two links side by side, for the bottom of the profile. */
export function LegalLinks() {
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <View style={styles.row}>
      <Text style={styles.link} onPress={() => open("terms")} accessibilityRole="link">
        {t("legal.terms")}
      </Text>
      <Text style={styles.link} onPress={() => open("privacy")} accessibilityRole="link">
        {t("legal.privacy")}
      </Text>
    </View>
  );
}

// The sign-up screen keeps its light colours in dark mode too
const light = StyleSheet.create({
  agree: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted, textAlign: "center", paddingHorizontal: 8 },
  inlineLink: { fontFamily: fonts.medium, color: colors.plum, textDecorationLine: "underline" },
});

const makeStyles = (c) => ({
  row: { flexDirection: "row", justifyContent: "center", gap: 20 },
  link: { fontFamily: fonts.medium, fontSize: 13, color: c.muted, paddingVertical: 6 },
});
