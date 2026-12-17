// apps/mobile/src/components/LegalLinks.jsx
// Terms of use and privacy policy live on the website; these open them in the browser.
import { Linking, StyleSheet, Text, View } from "react-native";
import { withSlots } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { WEB_URL } from "../lib/config";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";

const open = (page) => Linking.openURL(`${WEB_URL}/${page}`);

/** "By creating an account, you agree to the Terms of use and the Privacy policy." */
export function Agreement() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <Text style={styles.agree}>
      {withSlots(t, "legal.agree", ["terms", "privacy"]).map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <Text key={i} style={styles.inlineLink} onPress={() => open(part.slot)} accessibilityRole="link">
            {t(`legal.${part.slot}`)}
          </Text>
        )
      )}
    </Text>
  );
}

/** Two links side by side, for the bottom of the profile. */
export function LegalLinks() {
  const c = useColors();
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

const makeStyles = (c) => ({
  agree: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: c.muted, textAlign: "center", paddingHorizontal: 8 },
  inlineLink: { fontFamily: fonts.medium, color: c.ink, textDecorationLine: "underline" },
  row: { flexDirection: "row", justifyContent: "center", gap: 20 },
  link: { fontFamily: fonts.medium, fontSize: 13, color: c.muted, paddingVertical: 6 },
});
