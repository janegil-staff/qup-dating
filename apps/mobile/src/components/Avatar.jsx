// apps/mobile/src/components/Avatar.jsx
import { Image, StyleSheet, Text, View } from "react-native";
import { colors } from "../lib/theme";

export function Avatar({ person, size = 56, radius = 16, style }) {
  const photo = person.photos?.[0];
  const box = { width: size, height: size, borderRadius: radius };
  if (photo) return <Image source={{ uri: photo }} style={[box, style]} />;
  return (
    <View style={[styles.fallback, box, style]}>
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>{person.name?.[0]?.toUpperCase() ?? "?"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  initial: { color: colors.white, fontWeight: "800" },
});
