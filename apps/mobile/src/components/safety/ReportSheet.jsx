// apps/mobile/src/components/safety/ReportSheet.jsx
// Report someone: what happened (the reason moderators sort by), optional details, then they're also blocked.
// Shows a thank-you, then calls onDone so the screen can move on (leave the chat, skip the card).
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { REPORT_REASONS } from "@qup-dating/shared/schemas";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors, fonts } from "../../lib/theme";
import { useColors, useStyles } from "../../lib/themeMode";
import { Avatar } from "../Avatar";

export function ReportSheet({ person, reason: startReason = null, note = "", onClose, onDone }) {
  const t = useT();
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { api } = useAuth();
  const [reason, setReason] = useState(startReason);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const send = async () => {
    if (!reason) return;
    setBusy(true);
    setError("");
    try {
      await api.report(person.id, reason, [note, details.trim()].filter(Boolean).join("\n") || undefined);
      setSent(true);
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={sent ? onDone : onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={styles.backdrop} onPress={sent ? onDone : onClose}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            {sent ? (
              <View style={{ alignItems: "center", paddingVertical: 12, gap: 14 }}>
                <View style={styles.done}>
                  <Ionicons name="checkmark" size={30} color="#10b981" />
                </View>
                <Text style={[styles.title, { textAlign: "center" }]}>{t("report.thanks")}</Text>
                <Pressable onPress={onDone} style={[styles.primary, { alignSelf: "stretch", backgroundColor: colors.rose }]} accessibilityRole="button">
                  <Text style={styles.primaryText}>OK</Text>
                </Pressable>
              </View>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
                <View style={styles.head}>
                  <Avatar person={person} size={44} />
                  <Text style={[styles.title, { flex: 1 }]}>{t("report.title", { name: person.name })}</Text>
                </View>
                <Text style={styles.label}>{t("report.why")}</Text>
                <View style={{ gap: 8 }} accessibilityRole="radiogroup">
                  {REPORT_REASONS.map((key) => (
                    <Pressable
                      key={key}
                      onPress={() => setReason(key)}
                      style={[styles.option, reason === key && styles.optionOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: reason === key }}
                    >
                      <Ionicons name={reason === key ? "radio-button-on" : "radio-button-off"} size={20} color={reason === key ? colors.rose : c.muted} />
                      <Text style={styles.optionText}>{t(`report.${key}`)}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.label}>{t("report.details")}</Text>
                <TextInput value={details} onChangeText={setDetails} maxLength={900} multiline style={styles.input} placeholderTextColor={c.muted} />
                <Text style={styles.note}>{t("report.blocks", { name: person.name })}</Text>
                {!!error && <Text style={styles.error}>{error}</Text>}
                <Pressable onPress={send} disabled={!reason || busy} style={[styles.primary, (!reason || busy) && { opacity: 0.5 }]} accessibilityRole="button">
                  <Text style={styles.primaryText}>{t("report.send")}</Text>
                </Pressable>
                <Pressable onPress={onClose} style={styles.secondary} accessibilityRole="button">
                  <Text style={styles.secondaryText}>{t("account.cancel")}</Text>
                </Pressable>
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (c) => ({
  backdrop: { flex: 1, backgroundColor: "rgba(10,2,8,0.6)", justifyContent: "flex-end" },
  sheet: { maxHeight: "92%", backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 36 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontFamily: fonts.bold, fontSize: 20, color: c.ink },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: c.muted, marginTop: 4 },
  option: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: c.line, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 13 },
  optionOn: { borderColor: colors.rose, borderWidth: 2, backgroundColor: c.tint },
  optionText: { flex: 1, fontFamily: fonts.medium, fontSize: 15.5, color: c.ink },
  input: { minHeight: 84, borderWidth: 1, borderColor: c.line, borderRadius: 16, backgroundColor: c.surface2, padding: 12, fontFamily: fonts.regular, fontSize: 15, color: c.ink, textAlignVertical: "top" },
  note: { fontFamily: fonts.regular, fontSize: 14, color: c.muted, lineHeight: 20 },
  error: { fontFamily: fonts.medium, fontSize: 14, color: colors.danger },
  primary: { backgroundColor: colors.danger, borderRadius: 999, paddingVertical: 14, alignItems: "center", marginTop: 4 },
  primaryText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.white },
  secondary: { borderRadius: 999, paddingVertical: 12, alignItems: "center" },
  secondaryText: { fontFamily: fonts.medium, fontSize: 16, color: c.muted },
  done: { width: 60, height: 60, borderRadius: 30, backgroundColor: "rgba(16,185,129,0.15)", alignItems: "center", justifyContent: "center" },
});
