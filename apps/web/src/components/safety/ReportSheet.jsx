// apps/web/src/components/safety/ReportSheet.jsx
// Report someone: what happened (the reason moderators sort by), optional details, then they're also blocked.
// Shows a thank-you, then calls onDone so the page can move on (leave the chat, skip the card).
"use client";

import { useState } from "react";
import { REPORT_REASONS } from "@qup-dating/shared/schemas";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { Avatar } from "@/components/Avatar";

export function ReportSheet({ person, reason: startReason = null, note = "", onClose, onDone }) {
  const t = useT();
  const [reason, setReason] = useState(startReason);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const send = async (e) => {
    e.preventDefault();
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgb(10_2_8/0.6)] p-4 sm:items-center" onClick={sent ? onDone : onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(e) => e.stopPropagation()}
        className="sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] bg-surface p-6 text-ink shadow-2xl ring-1 ring-line"
      >
        {sent ? (
          <div className="py-4 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-2xl text-emerald-500" aria-hidden="true">
              ✓
            </span>
            <p className="mt-4 text-lg font-semibold">{t("report.thanks")}</p>
            <button autoFocus onClick={onDone} className="mt-6 w-full rounded-full bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700">
              OK
            </button>
          </div>
        ) : (
          <form onSubmit={send}>
            <div className="flex items-center gap-3">
              <span className="block size-11 shrink-0 overflow-hidden rounded-full">
                <Avatar person={person} size="lg" />
              </span>
              <h2 id="report-title" className="text-xl font-bold">
                {t("report.title", { name: person.name })}
              </h2>
            </div>
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-semibold text-muted">{t("report.why")}</legend>
              <div className="grid gap-2">
                {REPORT_REASONS.map((key) => (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 ring-1 transition ${reason === key ? "bg-tint ring-2 ring-rose" : "ring-line hover:bg-tint/60"}`}
                  >
                    <input type="radio" name="reason" value={key} checked={reason === key} onChange={() => setReason(key)} className="accent-[#ec1c5c]" />
                    <span className="font-medium">{t(`report.${key}`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-semibold text-muted">{t("report.details")}</span>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={900}
                rows={3}
                className="w-full resize-none rounded-2xl bg-surface-2 px-4 py-3 text-ink ring-1 ring-line outline-none focus:ring-2 focus:ring-rose"
              />
            </label>
            <p className="mt-3 text-sm text-muted">{t("report.blocks", { name: person.name })}</p>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-5 flex flex-col gap-2">
              <button type="submit" disabled={!reason || busy} className="rounded-full bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                {t("report.send")}
              </button>
              <button type="button" onClick={onClose} className="rounded-full py-3 font-medium text-muted hover:bg-tint">
                {t("account.cancel")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
