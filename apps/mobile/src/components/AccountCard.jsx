// apps/mobile/src/components/AccountCard.jsx
// "Account" on the profile: the email and its optional "Email confirmed" badge, change email, change or set a
// password, pause the profile, and email me my data.
import { useState } from "react";
import { I18nManager, Pressable, Switch, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useT } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";

const align = { textAlign: I18nManager.isRTL ? "right" : "left" };

export function AccountCard() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const t = useT();
  const { api, me, setMe } = useAuth();
  const [note, setNote] = useState("");
  const [pausing, setPausing] = useState(false);
  if (!me) return null;

  const pause = async (paused) => {
    setPausing(true);
    try {
      setMe((await api.setPaused(paused)).user);
    } catch {}
    setPausing(false);
  };

  const emailData = async () => {
    await api.emailMyData().catch(() => {});
    setNote(t("settings.dataSent", { email: me.email }));
  };

  return (
    <View style={styles.card}>
      <Text style={[styles.title, align]}>{t("settings.account")}</Text>

      <View style={styles.emailRow}>
        <Text style={[styles.email, align]} numberOfLines={1}>
          {me.email}
        </Text>
        {me.emailVerified ? (
          <View style={styles.badge} accessibilityRole="text">
            <Ionicons name="mail-open-outline" size={14} color={c.dark ? "#6ee7b7" : "#047857"} />
            <Text style={[styles.badgeText, { color: c.dark ? "#6ee7b7" : "#047857" }]}>{t("profile.emailConfirmed")}</Text>
          </View>
        ) : (
          <Pressable onPress={() => router.push("/confirm-email")} style={styles.confirm} accessibilityRole="button">
            <Text style={styles.confirmText}>{t("settings.confirmEmail")}</Text>
          </Pressable>
        )}
      </View>
      {!me.emailVerified && <Text style={[styles.hint, align]}>{t("settings.confirmEmailText")}</Text>}
      {!!note && (
        <Text style={styles.note} accessibilityLiveRegion="polite">
          {note}
        </Text>
      )}

      <Row label={t("settings.changeEmail")} onPress={() => router.push("/account-email")} />
      <Row label={t(me.hasPassword ? "settings.changePassword" : "settings.setPassword")} onPress={() => router.push("/account-password")} />

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowText, align]}>{t("settings.pause")}</Text>
          <Text style={[styles.hint, align]}>{t("settings.pauseText")}</Text>
        </View>
        <Switch
          value={Boolean(me.paused)}
          onValueChange={pause}
          disabled={pausing}
          trackColor={{ true: colors.rose, false: c.line }}
          thumbColor={colors.white}
          ios_backgroundColor={c.line}
          accessibilityLabel={t("settings.pause")}
        />
      </View>

      <Row label={t("settings.emailData")} hint={t("settings.downloadText")} icon="mail-outline" onPress={emailData} />
    </View>
  );
}

function Row({ label, hint, icon = I18nManager.isRTL ? "chevron-back" : "chevron-forward", onPress }) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]} accessibilityRole="button">
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowText, align]}>{label}</Text>
        {!!hint && <Text style={[styles.hint, align]}>{hint}</Text>}
      </View>
      <Ionicons name={icon} size={18} color={c.muted} />
    </Pressable>
  );
}

const makeStyles = (c) => ({
  card: { backgroundColor: c.surface, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: c.line },
  title: { fontFamily: fonts.semibold, fontSize: 17, color: c.ink },
  emailRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  email: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: c.ink },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: c.dark ? "rgba(16,185,129,0.15)" : "#d1fae5" },
  badgeText: { fontFamily: fonts.medium, fontSize: 12.5 },
  confirm: { backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  confirmText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 13 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: c.muted, marginTop: 2 },
  note: { fontFamily: fonts.medium, fontSize: 13.5, color: c.inkSoft, backgroundColor: c.tint, borderRadius: 12, padding: 10, marginTop: 10, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, borderTopWidth: 1, borderTopColor: c.line, marginTop: 10 },
  rowText: { fontFamily: fonts.medium, fontSize: 15, color: c.ink },
});
