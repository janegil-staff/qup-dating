// apps/mobile/src/app/(tabs)/profile.jsx
import { useState } from "react";
import { I18nManager, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { GENDERS } from "@qup-dating/shared/schemas";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors, fonts } from "../../lib/theme";
import { PrimaryButton } from "../../components/ui";
import { PhotoGrid } from "../../components/PhotoGrid";
import { unregisterPush } from "../../lib/push";
import { LanguagePicker } from "../../components/LanguagePicker";
import { LegalLinks } from "../../components/LegalLinks";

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
    await unregisterPush(api);
    await api.logout().catch(() => {});
    await signOut();
    router.replace("/welcome");
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.blush }}>
    <ScrollView contentContainerStyle={styles.content}>
      {me && <Text style={styles.title}>{me.name}</Text>}
      <PhotoGrid />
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

      <PrimaryButton label={t("profile.save")} onPress={save} arrow={false} />
      {!!status && <Text style={styles.status}>{status}</Text>}
      <Pressable onPress={logout}>
        <Text style={styles.signOut}>{t("auth.signOut")}</Text>
      </Pressable>
      <Pressable onPress={() => router.push("/delete-account")} accessibilityRole="button">
        <Text style={styles.delete}>{t("account.delete")}</Text>
      </Pressable>
      <LegalLinks />
    </ScrollView>
    </SafeAreaView>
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
  content: { padding: 20, gap: 20, paddingBottom: 40 },
  top: { alignItems: "center", gap: 10, marginBottom: 4 },
  title: { fontFamily: fonts.bold, fontSize: 26, color: colors.plum, textAlign: "center" },
  label: { fontSize: 14, fontFamily: fonts.semibold, color: colors.muted, textAlign: I18nManager.isRTL ? "right" : "left" },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 14, fontSize: 16, fontFamily: fonts.regular, color: colors.text, textAlign: I18nManager.isRTL ? "right" : "left" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.text, fontFamily: fonts.medium },
  status: { textAlign: "center", color: colors.muted, fontFamily: fonts.medium },
  signOut: { textAlign: "center", color: colors.muted, paddingVertical: 8, fontFamily: fonts.medium },
  delete: { textAlign: "center", color: colors.danger, paddingVertical: 8, fontFamily: fonts.medium },
});
