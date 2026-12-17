// apps/mobile/src/components/accountStyles.js
// Shared look of the small account screens (change password, change email).
import { colors, fonts } from "../lib/theme";

export const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  content: { padding: 24, paddingBottom: 40, gap: 6 },
  back: { alignSelf: "flex-start", padding: 4, marginBottom: 8 },
  icon: { alignSelf: "center", width: 64, height: 64, borderRadius: 32, backgroundColor: c.dark ? c.tint : colors.petal, alignItems: "center", justifyContent: "center", marginTop: 12 },
  title: { fontFamily: fonts.bold, fontSize: 28, color: c.ink, textAlign: "center", marginTop: 16 },
  text: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: c.muted, textAlign: "center", marginTop: 6 },
  form: { gap: 14, marginTop: 28 },
  error: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: c.errorBg, borderRadius: 12, padding: 12 },
  errorText: { flex: 1, color: c.errorInk, fontFamily: fonts.medium, fontSize: 14 },
  success: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: c.tint, borderRadius: 16, padding: 14 },
  successText: { flex: 1, color: c.ink, fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
});
