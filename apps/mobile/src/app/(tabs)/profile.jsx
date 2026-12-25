// apps/mobile/src/app/(tabs)/profile.jsx
// Profile editor: what other people see. Completeness meter and preview, photos, prompts, interests, goal and
// basics. Settings (who you want to meet, notifications, privacy, account …) are behind the gear.
import { useState } from "react";
import { I18nManager, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardView } from "../../components/KeyboardView";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { GENDERS } from "@qup-dating/shared/schemas";
import { LANGUAGES } from "@qup-dating/shared/languages";
import {
  GOALS,
  GOAL_KEYS,
  HEIGHT_MAX,
  HEIGHT_MIN,
  INTERESTS,
  INTEREST_KEYS,
  MAX_INTERESTS,
  MAX_LANGUAGES,
  MAX_PROMPTS,
  PROMPTS,
  PROMPT_MAX_LENGTH,
  profileCompleteness,
} from "@qup-dating/shared/profile-options";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors, fonts, gradients } from "../../lib/theme";
import { PrimaryButton } from "../../components/ui";
import { PhotoGrid } from "../../components/PhotoGrid";
import { Verify } from "../../components/Verify";
import { ProfileCard, ProfileDetails } from "../../components/ProfileCard";
import { useColors, useStyles } from "../../lib/themeMode";

const align = { textAlign: I18nManager.isRTL ? "right" : "left" };

const fromMe = (me) => ({
  name: me?.name ?? "",
  bio: me?.bio ?? "",
  gender: me?.gender ?? null,
  prompts: me?.prompts ?? [],
  interests: me?.interests ?? [],
  heightCm: me?.heightCm ?? null,
  job: me?.job ?? "",
  goal: me?.goal ?? null,
  languages: me?.languages ?? [],
});

export default function Profile() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, setMe } = useAuth();
  const [form, setForm] = useState(() => fromMe(me));
  const [heightText, setHeightText] = useState(me?.heightCm ? String(me.heightCm) : "");
  const [status, setStatus] = useState({ text: "", error: false });
  const [picker, setPicker] = useState(null); // { kind: "prompt", index } | { kind: "language" }
  const [preview, setPreview] = useState(false);
  const [previewDetails, setPreviewDetails] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const draft = { ...me, ...form, prompts: form.prompts.filter((p) => p.answer.trim()) };
  const { percent, next } = profileCompleteness(draft);
  const toggle = (list, value, max) => (list.includes(value) ? list.filter((x) => x !== value) : list.length < max ? [...list, value] : list);

  const save = async () => {
    setStatus({ text: "", error: false });
    try {
      const patch = {
        ...form,
        gender: form.gender ?? undefined,
        job: form.job.trim(),
        prompts: form.prompts.map((p) => ({ ...p, answer: p.answer.trim() })).filter((p) => p.answer),
      };
      const { user } = await api.updateProfile(patch);
      setMe(user);
      setForm(fromMe(user));
      setStatus({ text: "✓", error: false });
    } catch (err) {
      setStatus({ text: t(errorKey(err)), error: true });
    }
  };

  const onHeight = (text) => {
    const digits = text.replace(/\D/g, "").slice(0, 3);
    setHeightText(digits);
    const cm = Number(digits);
    set({ heightCm: cm >= HEIGHT_MIN && cm <= HEIGHT_MAX ? cm : null });
  };

  const usedPrompts = form.prompts.map((p) => p.key);
  const choosePrompt = (key) => {
    if (picker.index == null) set({ prompts: [...form.prompts, { key, answer: "" }] });
    else set({ prompts: form.prompts.map((p, i) => (i === picker.index ? { ...p, key } : p)) });
    setPicker(null);
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.tint }}>
      <KeyboardView>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Meter */}
          <View style={styles.meter}>
            <View style={styles.meterRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.meterTitle, align]}>{t("profile.edit")}</Text>
                <Text style={[styles.meterText, align]}>
                  {t("profile.complete", { percent })}
                  {next ? ` · ${t("profile.next", { item: t(next) })}` : ""}
                </Text>
              </View>
              <Pressable onPress={() => setPreview(true)} style={styles.previewButton} accessibilityLabel={t("swipe.viewProfile")}>
                <Ionicons name="eye-outline" size={20} color={colors.white} />
              </Pressable>
              <Pressable onPress={() => router.push("/settings")} style={styles.previewButton} accessibilityRole="button" accessibilityLabel={t("settings.title")}>
                <Ionicons name="settings-outline" size={20} color={colors.white} />
              </Pressable>
            </View>
            <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }}>
              <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${percent}%` }]} />
            </View>
          </View>

          <PhotoGrid />

          <Verify />

          <Card title={t("profile.bio")}>
            <TextInput style={styles.input} value={form.name} onChangeText={(name) => set({ name })} maxLength={50} placeholder={t("auth.name")} placeholderTextColor={c.muted} />
            <TextInput style={[styles.input, { minHeight: 96, textAlignVertical: "top" }]} multiline maxLength={500} value={form.bio} onChangeText={(bio) => set({ bio })} />
          </Card>

          <Card title={t("profile.prompts")} hint={t("profile.promptsHint")}>
            {form.prompts.map((p, i) => (
              <View key={i} style={styles.promptBox}>
                <View style={styles.promptHead}>
                  <Pressable onPress={() => setPicker({ kind: "prompt", index: i })} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Text style={[styles.promptQ, align]}>{t(`prompt.${p.key}`)}</Text>
                    <Ionicons name="chevron-down" size={14} color={colors.rose} />
                  </Pressable>
                  <Pressable onPress={() => set({ prompts: form.prompts.filter((_, j) => j !== i) })} hitSlop={10} accessibilityLabel={t("profile.remove")}>
                    <Ionicons name="close" size={20} color={c.muted} />
                  </Pressable>
                </View>
                <TextInput
                  style={styles.promptInput}
                  multiline
                  maxLength={PROMPT_MAX_LENGTH}
                  value={p.answer}
                  placeholder={t("profile.answerPlaceholder")}
                  placeholderTextColor={c.muted}
                  onChangeText={(answer) => set({ prompts: form.prompts.map((x, j) => (j === i ? { ...x, answer } : x)) })}
                />
                <Text style={styles.counter}>
                  {p.answer.length}/{PROMPT_MAX_LENGTH}
                </Text>
              </View>
            ))}
            {form.prompts.length < MAX_PROMPTS && (
              <Pressable onPress={() => setPicker({ kind: "prompt", index: null })} style={styles.addPrompt}>
                <Text style={styles.addPromptText}>+ {t("profile.choosePrompt")}</Text>
              </Pressable>
            )}
          </Card>

          <Card title={t("profile.interests")} hint={`${t("profile.interestsHint", { max: MAX_INTERESTS })} · ${form.interests.length}/${MAX_INTERESTS}`}>
            <View style={styles.chips}>
              {INTEREST_KEYS.map((key) => {
                const on = form.interests.includes(key);
                return (
                  <Chip
                    key={key}
                    active={on}
                    disabled={!on && form.interests.length >= MAX_INTERESTS}
                    onPress={() => set({ interests: toggle(form.interests, key, MAX_INTERESTS) })}
                    label={`${INTERESTS[key]} ${t(`interest.${key}`)}`}
                  />
                );
              })}
            </View>
          </Card>

          <Card title={t("profile.goal")}>
            {GOAL_KEYS.map((key) => (
              <Pressable key={key} onPress={() => set({ goal: form.goal === key ? null : key })} style={[styles.goal, form.goal === key && styles.goalOn]} accessibilityState={{ selected: form.goal === key }}>
                <Text style={styles.goalEmoji}>{GOALS[key]}</Text>
                <Text style={[styles.goalText, align]}>{t(`goal.${key}`)}</Text>
                {form.goal === key && <Ionicons name="checkmark-circle" size={22} color={colors.rose} />}
              </Pressable>
            ))}
          </Card>

          <Card title={t("profile.basics")}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ width: 110, gap: 6 }}>
                <Text style={[styles.label, align]}>{t("profile.height")}</Text>
                <View style={[styles.input, styles.withUnit]}>
                  <TextInput style={styles.unitInput} keyboardType="number-pad" value={heightText} onChangeText={onHeight} maxLength={3} />
                  <Text style={styles.unit}>cm</Text>
                </View>
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, align]}>{t("profile.job")}</Text>
                <TextInput style={styles.input} value={form.job} onChangeText={(job) => set({ job })} maxLength={60} />
              </View>
            </View>
            <Text style={[styles.label, align, { marginTop: 6 }]}>{t("profile.languages")}</Text>
            <View style={styles.chips}>
              {form.languages.map((code) => (
                <Pressable key={code} onPress={() => set({ languages: form.languages.filter((c) => c !== code) })} style={[styles.chip, styles.chipActive, styles.langChip]} accessibilityHint={t("profile.remove")}>
                  <Text style={[styles.chipText, { color: colors.white }]}>{LANGUAGES.find((l) => l.code === code)?.name ?? code}</Text>
                  <Ionicons name="close" size={14} color={colors.white} />
                </Pressable>
              ))}
              {form.languages.length < MAX_LANGUAGES && (
                <Pressable onPress={() => setPicker({ kind: "language" })} style={[styles.chip, styles.dashed]} accessibilityLabel={t("profile.languages")}>
                  <Text style={[styles.chipText, { color: colors.rose }]}>+</Text>
                </Pressable>
              )}
            </View>
          </Card>

          <Card title={t("profile.gender")}>
            <View style={styles.chips}>
              {GENDERS.map((g) => (
                <Chip key={g} active={form.gender === g} onPress={() => set({ gender: g })} label={t(`gender.${g}`)} />
              ))}
            </View>
          </Card>

          <PrimaryButton label={t("profile.save")} onPress={save} arrow={false} />
          {!!status.text && <Text style={[styles.status, status.error && { color: colors.danger }]}>{status.text}</Text>}
          <Pressable onPress={() => router.push("/settings")} style={styles.settingsRow} accessibilityRole="button">
            <Ionicons name="settings-outline" size={22} color={colors.rose} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingsTitle, align]}>{t("settings.title")}</Text>
              <Text style={[styles.hint, align]} numberOfLines={1}>
                {t("settings.summary")}
              </Text>
            </View>
            <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={18} color={c.muted} />
          </Pressable>
        </ScrollView>
      </KeyboardView>

      {/* Pick a prompt question or a language */}
      <Modal visible={!!picker} transparent animationType="slide" onRequestClose={() => setPicker(null)}>
        <Pressable style={styles.backdrop} onPress={() => setPicker(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={[styles.sheetTitle, align]}>{picker?.kind === "language" ? t("profile.languages") : t("profile.choosePrompt")}</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {picker?.kind === "language"
                ? LANGUAGES.filter((l) => !form.languages.includes(l.code)).map((l) => (
                    <Pressable
                      key={l.code}
                      style={styles.sheetRow}
                      onPress={() => {
                        set({ languages: [...form.languages, l.code] });
                        setPicker(null);
                      }}
                    >
                      <Text style={[styles.sheetRowText, align]}>{l.name}</Text>
                    </Pressable>
                  ))
                : PROMPTS.filter((key) => !usedPrompts.includes(key) || form.prompts[picker?.index]?.key === key).map((key) => (
                    <Pressable key={key} style={styles.sheetRow} onPress={() => choosePrompt(key)}>
                      <Text style={[styles.sheetRowText, align]}>{t(`prompt.${key}`)}</Text>
                    </Pressable>
                  ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Preview: your card as others see it */}
      <Modal visible={preview} animationType="fade" onRequestClose={() => setPreview(false)}>
        <View style={styles.previewScreen}>
          {previewDetails ? (
            <ProfileDetails person={{ ...draft, distanceKm: null }} onClose={() => setPreviewDetails(false)} />
          ) : (
            <SafeAreaView style={{ flex: 1, padding: 12 }}>
              <Pressable onPress={() => setPreview(false)} style={styles.previewClose} accessibilityLabel={t("swipe.close")} hitSlop={10}>
                <Ionicons name="close" size={26} color={colors.white} />
              </Pressable>
              <ProfileCard person={{ ...draft, distanceKm: null }} onInfo={() => setPreviewDetails(true)} />
            </SafeAreaView>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Card({ title, hint, children }) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, align]}>{title}</Text>
      {!!hint && <Text style={[styles.hint, align]}>{hint}</Text>}
      <View style={{ gap: 10, marginTop: 6 }}>{children}</View>
    </View>
  );
}

function Chip({ active, disabled, onPress, label }) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.chip, active && styles.chipActive, disabled && { opacity: 0.4 }]} accessibilityState={{ selected: active, disabled }}>
      <Text style={[styles.chipText, active && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c) => ({
  content: { padding: 16, gap: 16, paddingBottom: 48 },
  meter: { backgroundColor: colors.plum, borderRadius: 24, padding: 18, gap: 14 },
  meterRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  meterTitle: { fontFamily: fonts.bold, fontSize: 22, color: colors.white },
  meterText: { fontFamily: fonts.regular, fontSize: 14, color: "rgba(255,255,255,0.72)", marginTop: 2 },
  previewButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.15)", borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", alignItems: "center", justifyContent: "center" },
  track: { height: 9, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.15)", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5 },
  card: { backgroundColor: c.surface, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: c.line },
  locationBox: { marginTop: 8, gap: 12, backgroundColor: c.tint, borderRadius: 16, padding: 14 },
  locationLabel: { fontFamily: fonts.medium, fontSize: 12, color: c.muted },
  locationPlace: { fontFamily: fonts.semibold, fontSize: 16, color: c.ink },
  locationChange: { fontFamily: fonts.semibold, fontSize: 14, color: colors.rose },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 17, color: c.ink },
  hint: { fontFamily: fonts.regular, fontSize: 13, color: c.muted, marginTop: 2 },
  label: { fontSize: 13.5, fontFamily: fonts.semibold, color: c.muted },
  input: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 12, fontSize: 16, fontFamily: fonts.regular, color: c.ink, ...align },
  withUnit: { flexDirection: "row", alignItems: "center", paddingVertical: 0 },
  unitInput: { flex: 1, fontSize: 16, fontFamily: fonts.regular, color: c.ink, paddingVertical: 12 },
  unit: { fontFamily: fonts.medium, color: c.muted },
  promptBox: { backgroundColor: c.tint, borderRadius: 18, padding: 12, gap: 6 },
  promptHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  promptQ: { fontFamily: fonts.semibold, fontSize: 14, color: colors.rose, flexShrink: 1 },
  promptInput: { backgroundColor: c.surface, borderRadius: 12, padding: 12, minHeight: 64, textAlignVertical: "top", fontFamily: fonts.medium, fontSize: 17, color: c.ink, ...align },
  counter: { alignSelf: "flex-end", fontSize: 11, color: c.muted, fontFamily: fonts.regular },
  addPrompt: { borderWidth: 2, borderStyle: "dashed", borderColor: c.line, borderRadius: 18, paddingVertical: 16, alignItems: "center" },
  addPromptText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.rose },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: c.ink, fontFamily: fonts.medium, fontSize: 14 },
  langChip: { flexDirection: "row", alignItems: "center", gap: 6 },
  dashed: { borderStyle: "dashed", borderColor: colors.rose, minWidth: 48, alignItems: "center" },
  goal: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: c.line, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  goalOn: { borderColor: colors.rose, borderWidth: 2, backgroundColor: c.tint },
  goalEmoji: { fontSize: 22 },
  goalText: { flex: 1, fontFamily: fonts.medium, fontSize: 15.5, color: c.ink },
  segment: { flexDirection: "row", gap: 4, backgroundColor: c.surface2, borderRadius: 16, padding: 4 },
  segmentItem: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12 },
  segmentOn: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  segmentText: { fontFamily: fonts.medium, fontSize: 14, color: c.muted },
  segmentTextOn: { color: c.ink },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
  switchText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: c.ink },
  status: { textAlign: "center", color: c.muted, fontFamily: fonts.medium },
  signOut: { textAlign: "center", color: c.muted, paddingVertical: 8, fontFamily: fonts.medium },
  delete: { textAlign: "center", color: colors.danger, paddingVertical: 8, fontFamily: fonts.medium },
  settingsRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: c.line },
  settingsTitle: { fontFamily: fonts.semibold, fontSize: 16, color: c.ink },
  backdrop: { flex: 1, backgroundColor: "rgba(45,10,36,0.4)", justifyContent: "flex-end" },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 36 },
  sheetTitle: { fontFamily: fonts.semibold, fontSize: 17, color: c.ink, marginBottom: 8 },
  sheetRow: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.line },
  sheetRowText: { fontFamily: fonts.regular, fontSize: 16, color: c.ink },
  previewScreen: { flex: 1, backgroundColor: colors.night },
  previewClose: { alignSelf: "flex-end", padding: 6, marginBottom: 6 },
});
