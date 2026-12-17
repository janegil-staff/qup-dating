// apps/mobile/src/components/VerifiedBadge.jsx
// The blue check next to a verified person's name. It's a Text (an icon font), so it can sit inside a name line.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useT } from "../lib/i18n";

export const VERIFIED_BLUE = "#1d9bf0";

export function VerifiedBadge({ person, size = 20, style }) {
  const t = useT();
  if (!person?.verified) return null;
  return <Ionicons name="checkmark-circle" size={size} color={VERIFIED_BLUE} accessibilityLabel={t("verify.badge")} style={style} />;
}
