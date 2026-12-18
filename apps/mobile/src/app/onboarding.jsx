// apps/mobile/src/app/onboarding.jsx
// The guided first setup after sign-up: photos, interests, what you're looking for and one prompt, then into
// Discover. Every step saves as you go and can be skipped; "Do this later" skips the rest. Shown once.
import { useState } from "react";
import { I18nManager, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { GOAL_KEYS, GOALS, INTEREST_KEYS, INTERESTS, MAX_INTERESTS, PROMPT_MAX_LENGTH, PROMPTS } from "@qup-dating/shared/profile-options";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { PrimaryButton } from "../components/ui";
import { PhotoGrid } from "../components/PhotoGrid";
import { useColors, useStyles } from "../lib/themeMode";

const STEPS = ["photos", "interests", "goal", "prompt"];
const MIN_INTERESTS = 3;
const align = { textAlign: I18nManager.isRTL ? "right" : "left" };

export default function Onboarding() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, setMe } = useAuth();
  const [step, setStep] = useState(0); // 0–3 the steps, 4 done
  const [interests, setInterests] = useState(me?.interests ?? []);
  const [goal, setGoal] = useState(me?.goal ?? null);
  const [prompt, setPrompt] = useState(me?.prompts?.[0] ?? { key: PROMPTS[0], answer: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!me) return null;

  const finish = async () => {
    setBusy(true);
    try {
      setMe((await api.updateSettings({ onboarded: true })).user);
    } catch {}
    router.replace("/discover");
  };

  // Save what this step changed, then go on
  const next = async (patch) => {
    setError("");
    if (patch) {
      setBusy(true);
      try {
        setMe((await api.updateProfile(patch)).user);
      } catch (err) {
        setError(t(errorKey(err)));
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    setStep((s) => s + 1);
  };

  const name = STEPS[step];
  const actions = {
    photos: { ready: me.photos?.length > 0, patch: null },
    interests: { ready: interests.length >= MIN_INTERESTS, patch: { interests } },
    goal: { ready: Boolean(goal), patch: { goal } },
    prompt: { ready: prompt.answer.trim().length > 0, patch: { prompts: [{ key: prompt.key, answer: prompt.answer.trim() }, ...(me.prompts ?? []).slice(1)] } },
  }[name];

  if (step >= STEPS.length) {
    const photo = me.photos?.[0];
    return (
      <SafeAreaView style={[styles.screen, styles.done]}>
        <View style={styles.doneAvatar}>
          {photo ? <Image source={{ uri: photo }} style={styles.doneImg} /> : <Ionicons name="person" size={64} color={colors.rose} />}
          <View style={styles.doneCheck}>
            <Ionicons name="checkmark" size={20} color={colors.white} />
          </View>
        </View>
        <Text style={styles.doneTitle}>{t("setup.doneTitle", { name: me.name })}</Text>
        <Text style={styles.doneText}>{t("setup.doneText")}</Text>
        <PrimaryButton label={t("setup.start")} onPress={finish} disabled={busy} style={{ alignSelf: "stretch", marginTop: 28 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <View style={styles.topRow}>
            {step > 0 ? (
              <Pressable onPress={() => setStep(step - 1)} hitSlop={10} style={styles.back} accessibilityRole="button">
                <Ionicons name={I18nManager.isRTL ? "chevron-forward" : "chevron-back"} size={18} color={c.muted} />
                <Text style={styles.topText}>{t("setup.back")}</Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable onPress={finish} disabled={busy} hitSlop={10} accessibilityRole="button">
              <Text style={styles.topText}>{t("setup.later")}</Text>
            </Pressable>
          </View>
          <Text style={[styles.stepText, align]}>{t("setup.step", { n: step + 1, total: STEPS.length })}</Text>
          <View style={styles.bars} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: STEPS.length, now: step + 1 }}>
            {STEPS.map((s, i) => (
              <View key={s} style={[styles.bar, i <= step && styles.barOn]} />
            ))}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.titleRow}>
            <Text style={[styles.title, align]}>{t(`setup.${name}Title`)}</Text>
            {name === "interests" && <Text style={styles.count}>{interests.length}/{MAX_INTERESTS}</Text>}
          </View>
          <Text style={[styles.text, align]}>{t(`setup.${name}Text`)}</Text>

          {name === "photos" && <PhotoGrid />}

          {name === "interests" && (
            <View style={styles.chips}>
              {INTEREST_KEYS.map((key) => {
                const on = interests.includes(key);
                const disabled = !on && interests.length >= MAX_INTERESTS;
                return (
                  <Pressable
                    key={key}
                    disabled={disabled}
                    onPress={() => setInterests(on ? interests.filter((k) => k !== key) : [...interests, key])}
                    style={[styles.chip, on && styles.chipOn, disabled && { opacity: 0.4 }]}
                    accessibilityState={{ selected: on, disabled }}
                  >
                    <Text style={[styles.chipText, on && { color: colors.white }]}>{`${INTERESTS[key]} ${t(`interest.${key}`)}`}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {name === "goal" && (
            <View style={{ gap: 10 }} accessibilityRole="radiogroup">
              {GOAL_KEYS.map((key) => (
                <Pressable key={key} onPress={() => setGoal(key)} style={[styles.goal, goal === key && styles.goalOn]} accessibilityRole="radio" accessibilityState={{ checked: goal === key }}>
                  <Text style={styles.goalEmoji}>{GOALS[key]}</Text>
                  <Text style={[styles.goalText, align]}>{t(`goal.${key}`)}</Text>
                  {goal === key && <Ionicons name="checkmark-circle" size={22} color={colors.rose} />}
                </Pressable>
              ))}
            </View>
          )}

          {name === "prompt" && (
            <View style={{ gap: 14 }}>
              <View style={styles.chips}>
                {PROMPTS.map((key) => {
                  const on = prompt.key === key;
                  return (
                    <Pressable key={key} onPress={() => setPrompt({ ...prompt, key })} style={[styles.chip, on && styles.chipOn]} accessibilityState={{ selected: on }}>
                      <Text style={[styles.chipText, on && { color: colors.white }]}>{t(`prompt.${key}`)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.answerBox}>
                <Text style={[styles.answerQ, align]}>{t(`prompt.${prompt.key}`)}</Text>
                <TextInput
                  style={[styles.answer, align]}
                  value={prompt.answer}
                  onChangeText={(answer) => setPrompt({ ...prompt, answer })}
                  maxLength={PROMPT_MAX_LENGTH}
                  multiline
                  placeholderTextColor={c.muted}
                />
                <Text style={styles.answerCount}>
                  {prompt.answer.length}/{PROMPT_MAX_LENGTH}
                </Text>
              </View>
            </View>
          )}

          {!!error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          <View style={!actions.ready && { opacity: 0.5 }}>
            <PrimaryButton label={t("setup.continue")} arrow={false} onPress={() => next(actions.patch)} disabled={busy || !actions.ready} />
          </View>
          <Pressable onPress={() => next(null)} disabled={busy} hitSlop={8} style={styles.skip} accessibilityRole="button">
            <Text style={styles.topText}>{t("setup.skip")}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  header: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 28 },
  back: { flexDirection: "row", alignItems: "center", gap: 2 },
  topText: { fontFamily: fonts.medium, fontSize: 14.5, color: c.muted },
  stepText: { fontFamily: fonts.medium, fontSize: 13, color: c.muted },
  bars: { flexDirection: "row", gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: c.line },
  barOn: { backgroundColor: colors.rose },
  body: { padding: 20, paddingTop: 26, gap: 10, paddingBottom: 32 },
  titleRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 28, color: c.ink, letterSpacing: -0.4 },
  count: { fontFamily: fonts.medium, fontSize: 14, color: c.muted },
  text: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 22, color: c.muted, marginBottom: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: c.ink, fontFamily: fonts.medium, fontSize: 14 },
  goal: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15 },
  goalOn: { borderColor: colors.rose, borderWidth: 2, backgroundColor: c.tint },
  goalEmoji: { fontSize: 24 },
  goalText: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: c.ink },
  answerBox: { borderWidth: 2, borderColor: colors.rose, borderRadius: 18, backgroundColor: c.surface, padding: 16, gap: 6 },
  answerQ: { fontFamily: fonts.semibold, fontSize: 13, color: colors.rose },
  answer: { minHeight: 90, fontFamily: fonts.medium, fontSize: 17, color: c.ink, textAlignVertical: "top", ...(Platform.OS === "web" && { outlineStyle: "none" }) },
  answerCount: { alignSelf: "flex-end", fontFamily: fonts.regular, fontSize: 12, color: c.muted },
  error: { color: colors.rose, fontFamily: fonts.medium, fontSize: 14, marginTop: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 6, gap: 4 },
  skip: { alignSelf: "center", paddingVertical: 10 },
  done: { alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  doneAvatar: { width: 140, height: 140, borderRadius: 70, borderWidth: 4, borderColor: c.surface, backgroundColor: c.tint, alignItems: "center", justifyContent: "center", marginBottom: 24 },
  doneImg: { width: 132, height: 132, borderRadius: 66 },
  doneCheck: { position: "absolute", right: -2, bottom: 2, width: 38, height: 38, borderRadius: 19, backgroundColor: colors.rose, borderWidth: 3, borderColor: c.canvas, alignItems: "center", justifyContent: "center" },
  doneTitle: { fontFamily: fonts.bold, fontSize: 30, color: c.ink, textAlign: "center", letterSpacing: -0.4 },
  doneText: { fontFamily: fonts.regular, fontSize: 16, color: c.muted, textAlign: "center", marginTop: 8 },
});
