// apps/mobile/src/components/LikeComment.jsx
// Like one prompt or photo, with an optional comment. Opens from the hearts in the full profile.
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { COMMENT_MAX_LENGTH } from "@qup-dating/shared/schemas";
import { useT } from "../lib/i18n";
import { colors, fonts, gradients } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { Quote } from "./Quote";

export function LikeComment({ person, item, onSend, onClose }) {
  const t = useT();
  const c = useColors();
  const styles = useStyles(makeStyles);
  const [comment, setComment] = useState("");
  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={t("swipe.close")} />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <Text style={styles.name}>{person?.name}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t("swipe.close")}>
              <Ionicons name="close" size={24} color={c.muted} />
            </Pressable>
          </View>
          {item && <Quote quote={item.quote} />}
          <TextInput
            value={comment}
            onChangeText={setComment}
            autoFocus
            multiline
            maxLength={COMMENT_MAX_LENGTH}
            placeholder={t("swipe.commentPlaceholder")}
            placeholderTextColor={c.muted}
            style={styles.input}
          />
          <Text style={styles.count}>
            {comment.length}/{COMMENT_MAX_LENGTH}
          </Text>
          <Pressable onPress={() => onSend({ about: item.about, comment: comment.trim() || undefined })} accessibilityRole="button">
            <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.send}>
              <Ionicons name="heart" size={20} color={colors.white} />
              <Text style={styles.sendText}>{t("swipe.sendLike")}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (c) => ({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, paddingBottom: 34, gap: 12 },
  head: { flexDirection: "row", alignItems: "center" },
  name: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, color: c.ink },
  input: { minHeight: 64, backgroundColor: c.tint, borderRadius: 16, padding: 14, fontFamily: fonts.regular, fontSize: 16, color: c.ink, textAlignVertical: "top" },
  count: { alignSelf: "flex-end", marginTop: -6, fontFamily: fonts.regular, fontSize: 11, color: c.muted },
  send: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, paddingVertical: 15 },
  sendText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.white },
});
