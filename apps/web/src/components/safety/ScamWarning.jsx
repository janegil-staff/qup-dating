// apps/web/src/components/safety/ScamWarning.jsx
// A calm warning under a message that looks like the start of a romance scam (money, moving to another app, links
// or numbers), with a way to report. Shown once per kind and chat (see packages/shared/src/safety.js).
"use client";

import { useT } from "@/lib/i18n-client";

const TEXT = { money: "safety.scamMoney", offApp: "safety.scamOffApp", contact: "safety.scamContact" };

export function ScamWarning({ kind, onReport }) {
  const t = useT();
  return (
    <div role="note" className="my-2 flex max-w-[85%] gap-3 self-start rounded-2xl bg-amber-500/10 px-4 py-3 text-sm ring-1 ring-amber-500/30">
      <span aria-hidden="true" className="text-lg leading-5">
        🛡️
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-ink">{t("safety.scamTitle")}</p>
        <p className="mt-0.5 text-ink-soft">{t(TEXT[kind])}</p>
        <button type="button" onClick={onReport} className="mt-1.5 font-semibold text-red-600 hover:underline">
          {t("safety.report")}
        </button>
      </div>
    </div>
  );
}
