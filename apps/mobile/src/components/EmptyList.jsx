// apps/mobile/src/components/EmptyList.jsx
// An empty Matches or Messages tab: what's (not) here, and where to go instead.
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { colors, fonts } from "../lib/theme";
import { useStyles } from "../lib/themeMode";

export function EmptyList({ icon, text, href, action }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.box}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={36} color={colors.rose} />
      </View>
      <Text style={styles.text}>{text}</Text>
      {href && (
        <Pressable onPress={() => router.navigate(href)} style={styles.button} accessibilityRole="button">
          <Text style={styles.buttonText}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (c) => ({
  box: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 18 },
  icon: { width: 80, height: 80, borderRadius: 40, backgroundColor: c.tint, alignItems: "center", justifyContent: "center" },
  text: { textAlign: "center", color: c.muted, fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  button: { backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 12 },
  buttonText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 15 },
});
