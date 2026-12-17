// apps/mobile/src/app/(tabs)/discover.jsx
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import * as Location from "expo-location";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";

export default function Discover() {
  const t = useT();
  const { api, me, setMe } = useAuth();
  const [people, setPeople] = useState(null);
  const [match, setMatch] = useState(null);

  const load = useCallback(() => api.discover().then((r) => setPeople(r.people)).catch(() => setPeople([])), [api]);

  useEffect(() => {
    (async () => {
      // Ask for location once so "near me" works
      if (me && !me.hasLocation) {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === "granted") {
            const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            const { user } = await api.updateLocation({ lat: coords.latitude, lng: coords.longitude });
            setMe(user);
          }
        } catch {}
      }
      load();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const person = people?.[0];
  const next = () => setPeople((p) => p.slice(1));

  const decide = async (action) => {
    try {
      const res = action === "like" ? await api.like(person.id) : await api.pass(person.id);
      if (res.matched) setMatch(res);
    } catch {}
    next();
  };
  const safety = async (kind) => {
    try {
      if (kind === "block") await api.block(person.id);
      else await api.report(person.id, "other");
    } catch {}
    next();
  };

  if (!people) return <ActivityIndicator style={{ flex: 1 }} color={colors.brand} />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {person ? (
        <View style={styles.card}>
          <Avatar person={person} size={320} radius={0} style={styles.photo} />
          <View style={styles.body}>
            <Text style={styles.name}>
              {person.name}, {person.age}
            </Text>
            {person.distanceKm != null && <Text style={styles.muted}>{t("profile.distanceAway", { km: person.distanceKm })}</Text>}
            {!!person.bio && <Text style={styles.bio}>{person.bio}</Text>}
            <View style={styles.row}>
              <Pressable onPress={() => decide("pass")} style={[styles.button, styles.pass]}>
                <Text style={styles.passText}>✕ {t("swipe.pass")}</Text>
              </Pressable>
              <Pressable onPress={() => decide("like")} style={[styles.button, styles.like]}>
                <Text style={styles.likeText}>♥ {t("swipe.like")}</Text>
              </Pressable>
            </View>
            <View style={styles.safety}>
              <Pressable onPress={() => safety("report")}>
                <Text style={styles.small}>{t("safety.report")}</Text>
              </Pressable>
              <Pressable onPress={() => safety("block")}>
                <Text style={styles.small}>{t("safety.block")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <Text style={styles.empty}>{t("swipe.empty")}</Text>
      )}

      <Modal visible={!!match} transparent animationType="fade" onRequestClose={() => setMatch(null)}>
        <Pressable style={styles.overlay} onPress={() => setMatch(null)}>
          <View style={styles.matchBox}>
            <Text style={styles.matchTitle}>{t("swipe.itsAMatch")}</Text>
            <Text style={styles.matchText}>{match && t("swipe.matchWith", { name: match.person.name })}</Text>
            <Pressable
              style={[styles.button, styles.like, { alignSelf: "stretch" }]}
              onPress={() => {
                const id = match.matchId;
                setMatch(null);
                router.push(`/chat/${id}`);
              }}
            >
              <Text style={styles.likeText}>{t("chat.send")} →</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, flexGrow: 1 },
  card: { backgroundColor: colors.white, borderRadius: 24, overflow: "hidden" },
  photo: { width: "100%", height: 380 },
  body: { padding: 18, gap: 8 },
  name: { fontSize: 24, fontWeight: "800", color: colors.text },
  muted: { color: colors.muted },
  bio: { fontSize: 16, color: colors.text },
  row: { flexDirection: "row", gap: 12, marginTop: 8 },
  button: { flex: 1, borderRadius: 999, paddingVertical: 14, alignItems: "center" },
  pass: { borderWidth: 1, borderColor: colors.border },
  passText: { fontWeight: "700", color: colors.text },
  like: { backgroundColor: colors.brand },
  likeText: { fontWeight: "700", color: colors.white },
  safety: { flexDirection: "row", justifyContent: "center", gap: 20, marginTop: 6 },
  small: { color: colors.muted, fontSize: 12 },
  empty: { textAlign: "center", color: colors.muted, fontSize: 16, marginTop: 80, paddingHorizontal: 24 },
  overlay: { flex: 1, backgroundColor: "rgba(76,5,25,0.8)", justifyContent: "center", padding: 24 },
  matchBox: { backgroundColor: colors.white, borderRadius: 24, padding: 24, gap: 12, alignItems: "center" },
  matchTitle: { fontSize: 28, fontWeight: "800", color: colors.brand },
  matchText: { color: colors.muted, textAlign: "center" },
});
