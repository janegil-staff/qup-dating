// apps/mobile/src/app/(tabs)/profile.jsx
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { GENDERS } from "@qup-dating/shared/schemas";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";
import { LanguagePicker } from "../../components/LanguagePicker";

const DISTANCES = [5, 10, 25, 50, 100, 250, 500];

export default function Profile() {
  const t = useT();
  const { api, me, setMe, signOut } = useAuth();
  const [form, setForm] = useState({
    name: me?.name ?? "",
    bio: me?.bio ?? "",
    gender: me?.gender ?? null,
    interestedIn: me?.interestedIn ?? [],
    maxDistanceKm: me?.maxDistanceKm ?? 50,
  });
  const [status, setStatus] = useState("");

  const toggle = (g) =>
    setForm((f) => ({ ...f, interestedIn: f.interestedIn.includes(g) ? f.interestedIn.filter((x) => x !== g) : [...f.interestedIn, g] }));

  const save = async () => {
    setStatus("");
    try {
      const patch = { ...form, gender: form.gender ?? undefined };
      if (!patch.interestedIn.length) delete patch.interestedIn;
      const { user } = await api.updateProfile(patch);
      setMe(user);
      setStatus("✓");
    } catch (err) {
      setStatus(t(errorKey(err)));
    }
  };

  const logout = async () => {
    await api.logout().catch(() => {});
    await signOut();
    router.replace("/sign-in");
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Section label={t("auth.name")}>
        <TextInput style={styles.input} value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
      </Section>
      <Section label={t("profile.bio")}>
        <TextInput
          style={[styles.input, { minHeight: 96, textAlignVertical: "top" }]}
          multiline
          maxLength={500}
          value={form.bio}
          onChangeText={(bio) => setForm({ ...form, bio })}
        />
      </Section>
      <Section label={t("profile.gender")}>
        <View style={styles.chips}>
          {GENDERS.map((g) => (
            <Chip key={g} active={form.gender === g} onPress={() => setForm({ ...form, gender: g })} label={t(`gender.${g}`)} />
          ))}
        </View>
      </Section>
      <Section label={t("profile.interestedIn")}>
        <View style={styles.chips}>
          {GENDERS.map((g) => (
            <Chip key={g} active={form.interestedIn.includes(g)} onPress={() => toggle(g)} label={t(`gender.${g}`)} />
          ))}
        </View>
      </Section>
      <Section label={t("profile.maxDistance", { km: form.maxDistanceKm })}>
        <View style={styles.chips}>
          {DISTANCES.map((km) => (
            <Chip key={km} active={form.maxDistanceKm === km} onPress={() => setForm({ ...form, maxDistanceKm: km })} label={`${km}`} />
          ))}
        </View>
      </Section>
      <Section label={t("settings.language")}>
        <LanguagePicker />
      </Section>

      <Pressable onPress={save} style={styles.primary}>
        <Text style={styles.primaryText}>{t("profile.save")}</Text>
      </Pressable>
      {!!status && <Text style={styles.status}>{status}</Text>}
      <Pressable onPress={logout}>
        <Text style={styles.signOut}>{t("auth.signOut")}</Text>
      </Pressable>
    </ScrollView>
  );
}

function Section({ label, children }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function Chip({ active, onPress, label }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 18 },
  label: { fontSize: 13, fontWeight: "600", color: colors.muted },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 16, color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.text, fontWeight: "600" },
  primary: { backgroundColor: colors.brand, borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  primaryText: { color: colors.white, fontWeight: "700", fontSize: 16 },
  status: { textAlign: "center", color: colors.muted },
  signOut: { textAlign: "center", color: colors.muted, paddingVertical: 8 },
});
