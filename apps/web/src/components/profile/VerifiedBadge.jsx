// apps/web/src/components/profile/VerifiedBadge.jsx
"use client";

import { useT } from "@/lib/i18n-client";
import { VerifiedIcon } from "./icons";

/** Shown next to a name when the person is verified. */
export function VerifiedBadge({ person, className = "size-6" }) {
  const t = useT();
  if (!person?.verified) return null;
  return (
    <span role="img" aria-label={t("verify.badge")} title={t("verify.badge")} className="inline-flex shrink-0 self-center">
      <VerifiedIcon className={className} />
    </span>
  );
}
