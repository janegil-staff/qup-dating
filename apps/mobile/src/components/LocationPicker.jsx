// apps/mobile/src/components/LocationPicker.jsx
// "Where are you?": search for your city, or use the phone's location (asked only when tapped, so nobody has
// to turn on Location Services to use the app). Used in Discover and on the profile. onSaved(user) after saving.
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, I18nManager, Linking, Pressable, Text, TextInput, View } from "react-native";
import * as Location from "expo-location";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { placeLabel } from "@qup-dating/shared/profile-options";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts, gradients } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";

const align = { textAlign: I18nManager.isRTL ? "right" : "left" };

export function LocationPicker({ onSaved }) {
  const { t, locale } = useI18n();
  const { api } = useAuth();
  const c = useColors();
  const styles = useStyles(makeStyles);
  const [query, setQuery] = useState("");
  const [cities, setCities] = useState([]);
  const [searched, setSearched] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false); // said no before: only Settings can change it
  const latest = useRef("");

  useEffect(() => {
    const q = query.trim();
    latest.current = q;
    if (q.length < 2) {
      setCities([]);
      setSearched("");
      return;
    }
    const timer = setTimeout(() => {
      api
        .searchCities(q)
        .then((list) => {
          if (latest.current !== q) return;
          setCities(list);
          setSearched(q);
        })
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [query, api]);

  const save = async (call) => {
    setBusy(true);
    setError("");
    try {
      const { user } = await call();
      onSaved(user);
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  const useMine = async () => {
    setError("");
    setBusy(true);
    try {
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setBlocked(!canAskAgain);
        setError(t("location.denied"));
        setBusy(false);
        return;
      }
      const position = (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      await save(() => api.updateLocation({ lat: position.coords.latitude, lng: position.coords.longitude }));
    } catch {
      setError(t("location.denied"));
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Pressable onPress={useMine} disabled={busy} accessibilityRole="button" style={({ pressed }) => (pressed || busy) && { opacity: 0.8 }}>
        <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.mine}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Ionicons name="location" size={20} color={colors.white} />}
          <Text style={styles.mineText}>{t("location.useMine")}</Text>
        </LinearGradient>
      </Pressable>
      <View style={styles.orRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.rule} />
        <Text style={styles.or}>{t("location.or")}</Text>
        <View style={styles.rule} />
      </View>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("location.search")}
          placeholderTextColor={c.muted}
          accessibilityLabel={t("location.search")}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          style={[styles.input, align]}
        />
      </View>
      {cities.length > 0 && (
        <View style={styles.results}>
          {cities.map((city, i) => (
            <Pressable
              key={city.id}
              onPress={() => save(() => api.setCity(city.id))}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => [styles.result, i > 0 && styles.resultLine, pressed && { backgroundColor: c.tint }]}
            >
              <Ionicons name="location-outline" size={18} color={c.muted} />
              <Text style={[styles.resultText, align]} numberOfLines={1}>
                {placeLabel(city, locale)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {!!searched && cities.length === 0 && <Text style={[styles.note, align]}>{t("location.noResults")}</Text>}
      {!!error && <Text style={[styles.error, align]}>{error}</Text>}
      {blocked && (
        <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button">
          <Text style={styles.settings}>{t("location.openSettings")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (c) => ({
  mine: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, paddingVertical: 15 },
  mineText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.white },
  orRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  rule: { flex: 1, height: 1, backgroundColor: c.line },
  or: { fontFamily: fonts.regular, fontSize: 12, color: c.muted },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 14, paddingHorizontal: 14 },
  input: { flex: 1, paddingVertical: 13, fontFamily: fonts.regular, fontSize: 16, color: c.ink },
  results: { borderWidth: 1, borderColor: c.line, borderRadius: 14, overflow: "hidden", backgroundColor: c.surface },
  result: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  resultLine: { borderTopWidth: 1, borderTopColor: c.line },
  resultText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: c.ink },
  note: { fontFamily: fonts.regular, fontSize: 13, color: c.muted },
  error: { fontFamily: fonts.medium, fontSize: 13, color: "#dc2626" },
  settings: { fontFamily: fonts.semibold, fontSize: 14, color: colors.rose, textAlign: "center", paddingVertical: 4 },
});
