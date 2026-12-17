// apps/mobile/src/components/ChatMessage.jsx
// One chat message: text bubble, photo or GIF, with reactions underneath.
// Double-tap for ❤️, long-press for all reactions, tap a photo to see it full size.
import { useRef } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { REACTIONS } from "@qup-dating/shared/schemas";
import { useT } from "../lib/i18n";
import { colors, fonts, gradients } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { Quote } from "./Quote";

const MAX_MEDIA = 240;

export function ChatMessage({ m, picking, onPick, onReact, onOpenPhoto }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const lastTap = useRef(0);
  const mineReaction = m.reactions?.find((r) => r.mine)?.emoji ?? null;

  const react = (emoji) => {
    Haptics.selectionAsync().catch(() => {});
    onReact(m, mineReaction === emoji ? null : emoji);
  };
  const onPress = () => {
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
    onPick(picking ? null : m.id);
  };

  const media = (m.kind === "photo" || m.kind === "gif") && m.media;
  let content;
  if (media) {
    const scale = Math.min(1, MAX_MEDIA / Math.max(m.media.width, 1));
    const width = Math.max(120, m.media.width * scale);
    const height = Math.min(320, (width * m.media.height) / Math.max(m.media.width, 1));
    content = <Image source={{ uri: m.media.url }} style={[styles.media, { width, height }]} accessibilityLabel={m.kind === "photo" ? t("chat.photo") : "GIF"} />;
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
      {picking && (
        <View style={styles.picker} accessibilityRole="menu">
          {REACTIONS.map((emoji) => (
            <Pressable key={emoji} onPress={() => react(emoji)} style={[styles.pickerItem, mineReaction === emoji && styles.pickerOn]} accessibilityRole="menuitem" accessibilityLabel={emoji}>
              <Text style={styles.pickerEmoji}>{emoji}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {content && (
        <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={300} accessibilityHint={t("chat.react")}>
          {content}
        </Pressable>
      )}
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
});
