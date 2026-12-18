// apps/mobile/src/components/safety/ScamWarning.jsx
// A calm warning under a message that looks like the start of a romance scam (money, moving to another app, links
// or numbers), with a way to report. Shown once per kind and chat (see packages/shared/src/safety.js).
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useT } from "../../lib/i18n";
import { colors, fonts } from "../../lib/theme";
import { useStyles } from "../../lib/themeMode";

const TEXT = { money: "safety.scamMoney", offApp: "safety.scamOffApp", contact: "safety.scamContact" };

export function ScamWarning({ kind, onReport }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.box} accessibilityRole="summary">
      <Ionicons name="shield-checkmark" size={20} color="#d97706" />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title}>{t("safety.scamTitle")}</Text>
        <Text style={styles.text}>{t(TEXT[kind])}</Text>
        <Pressable onPress={onReport} hitSlop={8} accessibilityRole="button" style={{ alignSelf: "flex-start", marginTop: 4 }}>
          <Text style={styles.report}>{t("safety.report")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (c) => ({
  box: { flexDirection: "row", gap: 10, maxWidth: "88%", alignSelf: "flex-start", marginTop: 8, padding: 12, borderRadius: 16, backgroundColor: "rgba(245,158,11,0.12)", borderWidth: 1, borderColor: "rgba(245,158,11,0.35)" },
  title: { fontFamily: fonts.semibold, fontSize: 14, color: c.ink },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.inkSoft },
  report: { fontFamily: fonts.semibold, fontSize: 14, color: colors.danger },
});
