// apps/mobile/src/components/GenderPicker.jsx
// "I am": woman, man or non-binary, as three buttons. Used at sign-up; "Show me" starts from the answer.
import { I18nManager, Pressable, Text, View } from "react-native";
import { GENDERS } from "@qup-dating/shared/schemas";
import { useT } from "../lib/i18n";
import { colors, fonts } from "../lib/theme";
import { useStyles } from "../lib/themeMode";

export function GenderPicker({ value, onChange }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{t("profile.gender")}</Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t("profile.gender")}>
        {GENDERS.map((g) => {
          const on = value === g;
          return (
            <Pressable
              key={g}
              onPress={() => onChange(g)}
              style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && !on && { opacity: 0.7 }]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
            >
              <Text style={[styles.optionText, on && { color: colors.white }]} numberOfLines={1} adjustsFontSizeToFit>
                {t(`gender.${g}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (c) => ({
  label: { fontFamily: fonts.semibold, fontSize: 13.5, color: c.muted, textAlign: I18nManager.isRTL ? "right" : "left", marginStart: 4 },
  row: { flexDirection: "row", gap: 8 },
  option: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 14, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
  optionOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  optionText: { fontFamily: fonts.semibold, fontSize: 15, color: c.ink },
});
