// apps/web/src/components/LanguageSelect.jsx
"use client";

import { useRouter } from "next/navigation";
import { LANGUAGES } from "@qup-dating/shared/languages";
import { useI18n } from "@/lib/i18n-client";
import { api } from "@/lib/api";

export function LanguageSelect({ signedIn = false, className = "" }) {
  const { locale, t } = useI18n();
  const router = useRouter();

  const change = async (code) => {
    document.cookie = `lang=${code}; path=/; max-age=31536000; samesite=lax`;
    if (signedIn) await api.updateProfile({ locale: code }).catch(() => {});
    router.refresh();
  };

  return (
    <label className={`inline-flex items-center gap-2 text-sm ${className}`}>
      <span className="sr-only">{t("settings.language")}</span>
      <span aria-hidden>🌐</span>
      <select
        value={locale}
        onChange={(e) => change(e.target.value)}
        className={`rounded-lg border px-2 py-1.5 text-sm ${signedIn ? "border-line bg-surface text-ink" : "border-slate-200 bg-white"}`}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.name}
          </option>
        ))}
      </select>
    </label>
  );
}
