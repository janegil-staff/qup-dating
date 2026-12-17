// apps/mobile/src/components/Quote.jsx
// What a like pointed at: a prompt with its answer, or a photo. Used in the comment sheet, Likes You and chat.
import { I18nManager, Image, Text, View } from "react-native";
import { useT } from "../lib/i18n";
import { colors, fonts } from "../lib/theme";
import { useStyles } from "../lib/themeMode";

export function Quote({ quote, small = false, style }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  if (quote?.photo) return <Image source={{ uri: quote.photo }} style={[small ? styles.photoSmall : styles.photo, style]} />;
  if (!quote?.prompt) return null;
  return (
    <View style={[styles.box, style]}>
      <Text style={styles.question}>{t(`prompt.${quote.prompt}`)}</Text>
      <Text style={[styles.answer, small && styles.answerSmall]} numberOfLines={small ? 2 : undefined}>
        {quote.answer}
      </Text>
    </View>
  );
}

const align = { textAlign: I18nManager.isRTL ? "right" : "left" };
const makeStyles = (c) => ({
  box: { backgroundColor: c.tint, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: c.line, gap: 3 },
  question: { fontFamily: fonts.semibold, fontSize: 12, color: colors.rose, ...align },
  answer: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 23, color: c.ink, ...align },
  answerSmall: { fontSize: 14, lineHeight: 19 },
  photo: { width: 120, height: 150, borderRadius: 16 },
  photoSmall: { width: 64, height: 80, borderRadius: 12 },
});
