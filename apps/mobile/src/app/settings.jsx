// apps/mobile/src/app/settings.jsx
// Settings, behind the gear on the profile: who you want to meet, notifications, privacy, account, language and
// appearance, and at the bottom sign out, delete account and the legal pages. Everything saves as it changes.
import { useEffect, useRef, useState } from "react";
import { I18nManager, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { KeyboardView } from "../components/KeyboardView";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { GENDERS } from "@qup-dating/shared/schemas";
import { placeLabel } from "@qup-dating/shared/profile-options";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n, useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles, useTheme } from "../lib/themeMode";
import { unregisterPush } from "../lib/push";
import { signOutOfGoogle } from "../lib/socialSignIn";
import { LocationPicker } from "../components/LocationPicker";
import { LanguagePicker } from "../components/LanguagePicker";
import { AccountCard } from "../components/AccountCard";
import { LegalLinks } from "../components/LegalLinks";

const DISTANCES = [5, 10, 25, 50, 100, 250, 500];
const align = { textAlign: I18nManager.isRTL ? "right" : "left" };

export default function Settings() {
  const insets = useSafeAreaInsets();
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, setMe, signOut } = useAuth();
  if (!me) return null;

  // Switches show the change at once and go back if saving fails
  const save = async (change, call) => {
    const before = me;
    setMe({ ...me, ...change, notify: { ...me.notify, ...change.notify } });
    try {
      setMe((await call()).user);
    } catch {
      setMe(before);
    }
  };
  const notify = (kind) => (on) => save({ notify: { [kind]: on } }, () => api.updateSettings({ notify: { [kind]: on } }));

  const logout = async () => {
    await unregisterPush(api);
    await api.logout().catch(() => {});
    await signOutOfGoogle();
    await signOut();
    router.replace("/welcome");
  };
  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <View style={styles.header}>
        <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("nav.profile")}>
          <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={c.ink} />
        </Pressable>
        <Text style={styles.title}>{t("settings.title")}</Text>
      </View>

      <KeyboardView>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 48 + insets.bottom }]} keyboardShouldPersistTaps="handled">
          <Preferences />

          <Card title={t("settings.notifications")} hint={t("settings.notifyHint")}>
            <SwitchRow label={t("settings.notifyMessages")} value={me.notify?.messages !== false} onChange={notify("messages")} />
            <SwitchRow label={t("settings.notifyMatches")} value={me.notify?.matches !== false} onChange={notify("matches")} />
            <SwitchRow label={t("swipe.superLike")} value={me.notify?.likes !== false} onChange={notify("likes")} />
          </Card>

          <Card title={t("settings.privacy")}>
            <SwitchRow
              label={t("settings.showActive")}
              hint={t("settings.showActiveText")}
              value={me.showActive !== false}
              onChange={(on) => save({ showActive: on }, () => api.updateSettings({ showActive: on }))}
            />
            <SwitchRow
              label={t("settings.allowCalls")}
              hint={t("settings.allowCallsText")}
              value={me.allowCalls !== false}
              onChange={(on) => save({ allowCalls: on }, () => api.updateSettings({ allowCalls: on }))}
            />
            <SwitchRow label={t("settings.pause")} hint={t("settings.pauseText")} value={Boolean(me.paused)} onChange={(on) => save({ paused: on }, () => api.setPaused(on))} />
          </Card>

          <AccountCard />

          <Card title={t("settings.language")}>
            <LanguagePicker />
          </Card>

          <Appearance />

          <Pressable onPress={logout} accessibilityRole="button">
            <Text style={styles.signOut}>{t("auth.signOut")}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/delete-account")} accessibilityRole="button">
            <Text style={styles.delete}>{t("account.delete")}</Text>
          </Pressable>
          <LegalLinks />
        </ScrollView>
      </KeyboardView>
    </SafeAreaView>
  );
}

/** Show me, where I am, how far away and worldwide. Saved a moment after each change. */
function Preferences() {
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, setMe } = useAuth();
  const [form, setForm] = useState({ interestedIn: me.interestedIn ?? [], maxDistanceKm: me.maxDistanceKm ?? 50, worldwide: Boolean(me.worldwide) });
  const [status, setStatus] = useState({ text: "", error: false });
  const timer = useRef(null);
  const pending = useRef({});
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    pending.current = { ...pending.current, ...patch };
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const send = pending.current;
      pending.current = {};
      try {
        setMe((await api.updateProfile(send)).user);
        setStatus({ text: "✓", error: false });
      } catch (err) {
        setStatus({ text: t(errorKey(err)), error: true });
      }
    }, 500);
  };
  const toggleGender = (g) => {
    const list = form.interestedIn.includes(g) ? form.interestedIn.filter((x) => x !== g) : [...form.interestedIn, g];
    if (list.length) change({ interestedIn: list }); // at least one stays chosen
  };

  return (
    <Card title={t("profile.preferences")}>
      <Text style={[styles.label, align]}>{t("profile.interestedIn")}</Text>
      <View style={styles.chips}>
        {GENDERS.map((g) => (
          <Chip key={g} active={form.interestedIn.includes(g)} onPress={() => toggleGender(g)} label={t(`gender.${g}`)} />
        ))}
      </View>
      <YourLocation />
      <Text style={[styles.label, align, { marginTop: 6 }, form.worldwide && { opacity: 0.4 }]}>{t("profile.maxDistance", { km: form.maxDistanceKm })}</Text>
      <View style={[styles.chips, form.worldwide && { opacity: 0.4 }]} pointerEvents={form.worldwide ? "none" : "auto"}>
        {DISTANCES.map((km) => (
          <Chip key={km} active={form.maxDistanceKm === km} onPress={() => change({ maxDistanceKm: km })} label={`${km}`} />
        ))}
      </View>
      <SwitchRow label={t("profile.worldwide")} value={form.worldwide} onChange={(worldwide) => change({ worldwide })} />
      {!!status.text && (
        <Text style={[styles.status, status.error && { color: colors.danger }]} accessibilityLiveRegion="polite">
          {status.text}
        </Text>
      )}
    </Card>
  );
}

/** Where you are, as a city name, with a way to change it. Distances to other people start from here. */
function YourLocation() {
  const { t, locale } = useI18n();
  const styles = useStyles(makeStyles);
  const { me, setMe } = useAuth();
  const [open, setOpen] = useState(!me?.hasLocation);
  return (
    <View style={styles.locationBox}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Ionicons name="location" size={20} color={colors.rose} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.locationLabel, align]}>{t("location.yours")}</Text>
          <Text style={[styles.locationPlace, align]} numberOfLines={1}>
            {me?.hasLocation ? placeLabel(me.place, locale) || "✓" : "–"}
          </Text>
        </View>
        {me?.hasLocation && (
          <Pressable onPress={() => setOpen(!open)} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: open }}>
            <Text style={styles.locationChange}>{t("location.change")}</Text>
          </Pressable>
        )}
      </View>
      {open && (
        <LocationPicker
          onSaved={(user) => {
            setMe(user);
            setOpen(false);
          }}
        />
      )}
    </View>
  );
}

function Appearance() {
  const t = useT();
  const styles = useStyles(makeStyles);
  const { mode, setMode } = useTheme();
  const options = [
    ["system", t("settings.themeSystem")],
    ["light", t("settings.themeLight")],
    ["dark", t("settings.themeDark")],
  ];
  return (
    <Card title={t("settings.theme")}>
      <View style={styles.segment} accessibilityRole="radiogroup">
        {options.map(([value, label]) => (
          <Pressable key={value} onPress={() => setMode(value)} style={[styles.segmentItem, mode === value && styles.segmentOn]} accessibilityRole="radio" accessibilityState={{ checked: mode === value }}>
            <Text style={[styles.segmentText, mode === value && styles.segmentTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

function Card({ title, hint, children }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, align]}>{title}</Text>
      {!!hint && <Text style={[styles.hint, align]}>{hint}</Text>}
      <View style={{ gap: 10, marginTop: 8 }}>{children}</View>
    </View>
  );
}

function Chip({ active, onPress, label }) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]} accessibilityState={{ selected: active }}>
      <Text style={[styles.chipText, active && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

function SwitchRow({ label, hint, value, onChange }) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.switchRow}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.switchText, align]}>{label}</Text>
        {!!hint && <Text style={[styles.hint, align]}>{hint}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.rose, false: c.line }}
        thumbColor={colors.white}
        activeThumbColor={colors.white}
        ios_backgroundColor={c.line}
        accessibilityLabel={label}
      />
    </View>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.tint },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10 },
  title: { fontFamily: fonts.bold, fontSize: 28, color: c.ink },
  content: { padding: 16, paddingTop: 4, gap: 16, paddingBottom: 48 },
  card: { backgroundColor: c.surface, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: c.line },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 17, color: c.ink },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: c.muted, marginTop: 2 },
  label: { fontSize: 13.5, fontFamily: fonts.semibold, color: c.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: c.ink, fontFamily: fonts.medium, fontSize: 14 },
  locationBox: { marginTop: 8, gap: 12, backgroundColor: c.tint, borderRadius: 16, padding: 14 },
  locationLabel: { fontFamily: fonts.medium, fontSize: 12, color: c.muted },
  locationPlace: { fontFamily: fonts.semibold, fontSize: 16, color: c.ink },
  locationChange: { fontFamily: fonts.semibold, fontSize: 14, color: colors.rose },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  switchText: { fontFamily: fonts.medium, fontSize: 15, color: c.ink },
  segment: { flexDirection: "row", gap: 4, backgroundColor: c.surface2, borderRadius: 16, padding: 4 },
  segmentItem: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12 },
  segmentOn: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  segmentText: { fontFamily: fonts.medium, fontSize: 14, color: c.muted },
  segmentTextOn: { color: c.ink },
  status: { color: c.muted, fontFamily: fonts.medium, fontSize: 13 },
  signOut: { textAlign: "center", color: c.muted, paddingVertical: 8, fontFamily: fonts.medium },
  delete: { textAlign: "center", color: colors.danger, paddingVertical: 8, fontFamily: fonts.medium },
});
