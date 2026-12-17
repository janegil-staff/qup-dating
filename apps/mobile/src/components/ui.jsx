// apps/mobile/src/components/ui.jsx
// Shared building blocks for the Qup Dating look: logo, buttons, inputs, page dots.
import { useState } from "react";
import { I18nManager, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts, gradients, shadow } from "../lib/theme";
import { useColors } from "../lib/themeMode";

/** Heart + "Qup Dating". `light` for use on photos; otherwise it follows the theme. */
export function Logo({ size = 24, light = false, style }) {
  const c = useColors();
  return (
    <View style={[styles.logo, style]}>
      <Ionicons name="heart-outline" size={size * 1.35} color={colors.rose} />
      <Text style={[styles.logoText, { fontSize: size }]}>
        <Text style={{ color: light ? colors.white : c.ink }}>Qup </Text>
        <Text style={{ color: colors.rose }}>Dating</Text>
      </Text>
    </View>
  );
}

const Arrow = ({ color }) => (
  <Ionicons name="arrow-forward" size={20} color={color} style={I18nManager.isRTL && { transform: [{ scaleX: -1 }] }} />
);

/** Rose gradient pill with an arrow. */
export function PrimaryButton({ label, onPress, disabled, arrow = true, style }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [style, (pressed || disabled) && { opacity: 0.75 }]}>
      <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.primary, shadow, { shadowColor: colors.rose }]}>
        <Text style={styles.primaryText}>{label}</Text>
        {arrow && <Arrow color={colors.white} />}
      </LinearGradient>
    </Pressable>
  );
}

/** Text field with an icon in front; `secure` adds a show/hide toggle. Follows the theme. */
export function Field({ icon, secure = false, ...props }) {
  const c = useColors();
  const [hidden, setHidden] = useState(secure);
  return (
    <View style={[styles.field, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Ionicons name={icon} size={20} color={c.muted} />
      <TextInput
        style={[styles.fieldInput, { color: c.ink }]}
        placeholderTextColor={c.muted}
        selectionColor={colors.rose}
        keyboardAppearance={c.dark ? "dark" : "light"}
        secureTextEntry={hidden}
        {...props}
      />
      {secure && (
        <Pressable onPress={() => setHidden(!hidden)} hitSlop={10} accessibilityRole="button">
          <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={c.muted} />
        </Pressable>
      )}
    </View>
  );
}

export function Dots({ count, active, light = false }) {
  const c = useColors();
  return (
    <View style={styles.dots}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            { backgroundColor: i === active ? colors.rose : light || c.dark ? "rgba(255,255,255,0.3)" : colors.petal },
            i === active && { width: 18 },
          ]}
        />
      ))}
    </View>
  );
}

/** Short rose brush stroke under headings. */
export const Underline = ({ style }) => <View style={[styles.underline, style]} />;

const styles = StyleSheet.create({
  logo: { flexDirection: "row", alignItems: "center", gap: 6 },
  logoText: { fontFamily: fonts.bold, letterSpacing: -0.5 },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 999, paddingVertical: 17, paddingHorizontal: 28 },
  primaryText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 18 },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  fieldInput: { flex: 1, paddingVertical: 15, fontSize: 16, fontFamily: fonts.regular, color: colors.text, textAlign: I18nManager.isRTL ? "right" : "left" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  underline: { width: 72, height: 4, borderRadius: 2, backgroundColor: colors.rose, transform: [{ rotate: "-2deg" }] },
});
