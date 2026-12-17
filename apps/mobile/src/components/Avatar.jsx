// apps/mobile/src/components/Avatar.jsx
import { Image, StyleSheet, Text } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, fonts, gradients } from "../lib/theme";

export function Avatar({ person, size = 56, radius, style }) {
  const r = radius ?? size / 2;
  const box = { width: size, height: size, borderRadius: r };
  const photo = person.photos?.[0];
  if (photo) return <Image source={{ uri: photo }} style={[box, style]} />;
  return (
    <LinearGradient colors={gradients.rose} style={[styles.fallback, box, style]}>
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>{person.name?.[0]?.toUpperCase() ?? "?"}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: "center", justifyContent: "center" },
  initial: { color: colors.white, fontFamily: fonts.bold },
});
