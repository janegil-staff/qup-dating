// apps/mobile/src/components/ChatMessage.jsx
// One chat message: text bubble, photo or GIF, with reactions underneath.
// Double-tap for ❤️, long-press for all reactions (and Delete on your own), tap a photo to see it full size.
import { useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { REACTIONS } from "@qup-dating/shared/schemas";
import { callLogText } from "@qup-dating/shared/realtime";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useT } from "../lib/i18n";
import { colors, fonts, gradients } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { Quote } from "./Quote";

const MAX_MEDIA = 240;

export function ChatMessage({ m, time, picking, onPick, onReact, onDelete, onOpenPhoto, otherName = "", onReportPhoto }) {
  if (m.kind === "call") return <CallLine m={m} time={time} />;
  if (m.deleted) return <DeletedLine m={m} />;
  return <Bubble m={m} picking={picking} onPick={onPick} onReact={onReact} onDelete={onDelete} onOpenPhoto={onOpenPhoto} otherName={otherName} onReportPhoto={onReportPhoto} />;
}

// A photo the check thinks may contain nudity is blurred for the person it was sent to, until they choose to see it
// (and they can report it right there). The sender is told it's shown blurred.
function Bubble({ m, picking, onPick, onReact, onDelete, onOpenPhoto, otherName, onReportPhoto }) {
  const [revealed, setRevealed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const hidden = m.kind === "photo" && m.media?.sensitive && !m.mine && !revealed;
  const t = useT();
  const styles = useStyles(makeStyles);
  const lastTap = useRef(0);
  const mineReaction = m.reactions?.find((r) => r.mine)?.emoji ?? null;

  const react = (emoji) => {
    Haptics.selectionAsync().catch(() => {});
    onReact(m, mineReaction === emoji ? null : emoji);
  };
  const onPress = () => {
    if (hidden) return; // only the buttons on the blurred photo do something
    const now = Date.now();
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      react("❤️");
    } else {
      lastTap.current = now;
      if (m.kind === "photo") setTimeout(() => lastTap.current && onOpenPhoto(m.media.url), 310);
    }
  };
  const onLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setConfirming(false);
    onPick(picking ? null : m.id);
  };
  const remove = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    setConfirming(false);
    onDelete(m);
  };

  const media = (m.kind === "photo" || m.kind === "gif") && m.media;
  let content;
  if (media) {
    const scale = Math.min(1, MAX_MEDIA / Math.max(m.media.width, 1));
    const width = Math.max(120, m.media.width * scale);
    const height = Math.min(320, (width * m.media.height) / Math.max(m.media.width, 1));
    content = hidden ? (
      <View style={[styles.media, { width, height: Math.max(height, 190), overflow: "hidden" }]}>
        <Image source={{ uri: m.media.url }} style={StyleSheet.absoluteFill} blurRadius={45} />
        <View style={styles.sensitive}>
          <Ionicons name="eye-off" size={24} color={colors.white} />
          <Text style={styles.sensitiveText}>{t("chat.sensitive")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable onPress={() => setRevealed(true)} style={styles.sensitiveView} accessibilityRole="button">
              <Text style={styles.sensitiveViewText}>{t("chat.tapToView")}</Text>
            </Pressable>
            {onReportPhoto && (
              <Pressable onPress={onReportPhoto} style={styles.sensitiveReport} accessibilityRole="button">
                <Text style={styles.sensitiveReportText}>{t("safety.report")}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    ) : (
      <Image source={{ uri: m.media.url }} style={[styles.media, { width, height }]} accessibilityLabel={m.kind === "photo" ? t("chat.photo") : "GIF"} />
    );
  } else if (m.mine) {
    content = (
      <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.bubble, styles.mine]}>
        <Text style={[styles.text, { color: colors.white }]}>{m.text}</Text>
      </LinearGradient>
    );
  } else {
    content = (
      <View style={[styles.bubble, styles.theirs]}>
        <Text style={styles.text}>{m.text}</Text>
      </View>
    );
  }

  const quote = m.kind === "reply" && m.quote && (
    <View style={{ flexDirection: m.mine ? "row-reverse" : "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
      <Quote quote={m.quote} small style={!m.quote.photo && { maxWidth: 250 }} />
      {!m.text && <Text style={{ fontSize: 24 }}>❤️</Text>}
    </View>
  );
  if (m.kind === "reply" && !m.text) content = null;

  return (
    <View style={{ alignItems: m.mine ? "flex-end" : "flex-start", maxWidth: "80%" }}>
      {quote}
      {picking && confirming && (
        <View style={[styles.picker, styles.confirm]} accessibilityRole="alert">
          <Text style={styles.confirmText}>{t("chat.deleteConfirm")}</Text>
          <Pressable onPress={() => setConfirming(false)} style={styles.confirmCancel} accessibilityRole="button">
            <Text style={styles.confirmCancelText}>{t("account.cancel")}</Text>
          </Pressable>
          <Pressable onPress={remove} style={styles.confirmDelete} accessibilityRole="button">
            <Text style={styles.confirmDeleteText}>{t("chat.delete")}</Text>
          </Pressable>
        </View>
      )}
      {picking && !confirming && (
        <View style={styles.picker} accessibilityRole="menu">
          {REACTIONS.map((emoji) => (
            <Pressable key={emoji} onPress={() => react(emoji)} style={[styles.pickerItem, mineReaction === emoji && styles.pickerOn]} accessibilityRole="menuitem" accessibilityLabel={emoji}>
              <Text style={styles.pickerEmoji}>{emoji}</Text>
            </Pressable>
          ))}
          {m.mine && onDelete && (
            <>
              <View style={styles.pickerDivider} />
              <Pressable onPress={() => setConfirming(true)} style={styles.pickerItem} accessibilityRole="menuitem" accessibilityLabel={t("chat.delete")}>
                <Ionicons name="trash-outline" size={21} color={colors.rose} />
              </Pressable>
            </>
          )}
        </View>
      )}
      {content && (
        <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={300} accessibilityHint={t("chat.react")}>
          {content}
        </Pressable>
      )}
      {m.kind === "photo" && m.media?.sensitive && m.mine && !!otherName && <Text style={styles.sensitiveMine}>{t("chat.sensitiveMine", { name: otherName })}</Text>}
      {m.reactions?.length > 0 && (
        <View style={[styles.reactions, m.mine ? { marginEnd: 10 } : { marginStart: 10 }]}>
          {m.reactions.map((r, i) => (
            <Pressable key={i} onPress={() => r.mine && react(r.emoji)} style={[styles.reaction, r.mine && styles.reactionMine]}>
              <Text style={styles.reactionEmoji}>{r.emoji}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const makeStyles = (c) => ({
  sensitive: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", gap: 8, padding: 12 },
  sensitiveText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white, textAlign: "center" },
  sensitiveView: { backgroundColor: "rgba(255,255,255,0.92)", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  sensitiveViewText: { fontFamily: fonts.semibold, fontSize: 13, color: "#2d0a24" },
  sensitiveReport: { backgroundColor: colors.danger, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  sensitiveReportText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.white },
  sensitiveMine: { fontFamily: fonts.regular, fontSize: 12, color: c.muted, marginTop: 4 },
  bubble: { paddingHorizontal: 15, paddingVertical: 10, borderRadius: 22 },
  mine: { borderBottomEndRadius: 6 },
  theirs: { backgroundColor: c.surface, borderBottomStartRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line },
  text: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: c.ink },
  media: { borderRadius: 20, backgroundColor: c.surface2 },
  reactions: { flexDirection: "row", gap: 3, marginTop: -8 },
  reaction: { backgroundColor: c.surface, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: c.line },
  reactionMine: { borderColor: colors.rose },
  reactionEmoji: { fontSize: 14 },
  picker: { flexDirection: "row", gap: 2, backgroundColor: c.surface, borderRadius: 999, padding: 4, marginBottom: 6, borderWidth: 1, borderColor: c.line, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  pickerItem: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  pickerOn: { backgroundColor: c.tint },
  pickerEmoji: { fontSize: 22 },
  pickerDivider: { width: StyleSheet.hairlineWidth, backgroundColor: c.line, marginVertical: 6, marginHorizontal: 2 },
  confirm: { alignItems: "center", gap: 6, paddingStart: 14 },
  confirmText: { fontFamily: fonts.medium, fontSize: 14, color: c.ink, flexShrink: 1 },
  confirmCancel: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 },
  confirmCancelText: { fontFamily: fonts.medium, fontSize: 14, color: c.muted },
  confirmDelete: { backgroundColor: colors.danger, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  confirmDeleteText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white },
  deleted: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 22, borderWidth: 1, borderColor: c.line, paddingHorizontal: 14, paddingVertical: 9 },
  deletedText: { fontFamily: fonts.regular, fontStyle: "italic", fontSize: 14, color: c.muted },
});

/** Where a deleted message was: "Message deleted", on the sender's side. */
function DeletedLine({ m }) {
  const t = useT();
  const c = useColors();
  const styles = useStyles(makeStyles);
  return (
    <View style={{ alignItems: m.mine ? "flex-end" : "flex-start", maxWidth: "80%" }}>
      <View style={[styles.deleted, m.mine ? { borderBottomEndRadius: 6 } : { borderBottomStartRadius: 6 }]}>
        <Ionicons name="ban-outline" size={15} color={c.muted} />
        <Text style={styles.deletedText}>{t("chat.deleted")}</Text>
      </View>
    </View>
  );
}

/** A video call in the chat: "Video call · 3:25", or missed / declined. Missed calls to you are in rose. */
function CallLine({ m, time }) {
  const t = useT();
  const c = useColors();
  const [key, values] = callLogText(m.call);
  const missed = m.call?.status !== "answered";
  const alert = missed && !m.mine;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.surface, borderRadius: 999, borderWidth: 1, borderColor: c.line, paddingVertical: 7, paddingStart: 7, paddingEnd: 14 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: alert ? "rgba(236,28,92,0.14)" : c.tint }}>
        <Ionicons name={missed ? "videocam-off-outline" : "videocam-outline"} size={16} color={alert ? colors.rose : c.muted} />
      </View>
      <Text style={{ fontFamily: fonts.medium, fontSize: 14, color: alert ? colors.rose : c.ink }}>{t(key, values)}</Text>
      {!!time && <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: c.muted }}>{time}</Text>}
    </View>
  );
}
