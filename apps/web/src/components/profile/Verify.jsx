// apps/web/src/components/profile/Verify.jsx
// "Verified profile" on the profile page: get a pose, take a selfie copying it, send it for review.
"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { VERIFY_POSES } from "@qup-dating/shared/schemas";
import { submitSelfie } from "@qup-dating/shared/api";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useRealtime } from "@/lib/realtime";
import { VerifiedIcon, XIcon } from "./icons";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const poseText = (t, pose) => t(`verify.pose${cap(pose)}`);

export function Verify({ me, setMe }) {
  const t = useT();
  const [started, setStarted] = useState(null); // { pose, upload } while the dialog is open
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const v = me.verification ?? { status: "none" };

  // The admin's decision arrives live
  useRealtime("verification:update", () => {
    api
      .me()
      .then(({ user }) => setMe(user))
      .catch(() => {});
  });

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      setStarted(await api.verifyStart());
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
      <div className="flex items-start gap-4 p-6">
        <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${v.status === "approved" ? "bg-[#1d9bf0]/15" : "bg-tint"}`}>
          <VerifiedIcon className={`size-7 ${v.status === "approved" ? "" : "opacity-40 grayscale"}`} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-ink">{v.status === "rejected" ? t("verify.rejected") : t("verify.title")}</h2>
          <p className="mt-1 text-sm text-muted">
            {v.status === "approved" && t("verify.approved")}
            {v.status === "pending" && t("verify.pending")}
            {v.status === "none" && t("verify.intro")}
            {v.status === "rejected" && (v.reason ? t(`verify.reason${cap(v.reason)}`) : t("verify.intro"))}
          </p>
          {(v.status === "none" || v.status === "rejected") && (
            <button
              type="button"
              onClick={start}
              disabled={busy}
              className="mt-4 rounded-full bg-[#1d9bf0] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(29,155,240,0.9)] hover:bg-[#1a8cd8] disabled:opacity-60"
            >
              {v.status === "rejected" ? t("verify.tryAgain") : t("verify.start")}
            </button>
          )}
          {error && (
            <p role="alert" className="mt-2 text-sm font-medium text-red-600">
              {error}
            </p>
          )}
        </div>
      </div>
      {started && <SelfieDialog started={started} onClose={() => setStarted(null)} onSent={(user) => (setMe(user), setStarted(null))} />}
    </section>
  );
}

function SelfieDialog({ started, onClose, onSent }) {
  const t = useT();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const { user } = await submitSelfie(api, started, file);
      onSent(user);
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="verify-title">
      <div className="w-full max-w-sm rounded-t-3xl bg-surface p-6 text-ink shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center">
          <h2 id="verify-title" className="flex-1 text-lg font-semibold">
            {t("verify.title")}
          </h2>
          <button onClick={onClose} className="rounded-full p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label={t("swipe.close")}>
            <XIcon className="size-5" />
          </button>
        </div>

        {preview ? (
          <div className="relative mt-4 overflow-hidden rounded-2xl">
            <img src={preview} alt="" className="aspect-[3/4] w-full object-cover" />
            <span className="absolute bottom-3 start-3 flex items-center gap-2 rounded-full bg-black/55 py-1.5 ps-2 pe-3.5 text-sm font-medium text-white backdrop-blur">
              <span className="text-xl">{VERIFY_POSES[started.pose]}</span> {poseText(t, started.pose)}
            </span>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-tint px-6 py-8 text-center">
            <p className="text-sm font-medium text-muted">{t("verify.copyPose")}</p>
            <p className="pose-wiggle mt-3 text-8xl leading-none" aria-hidden="true">
              {VERIFY_POSES[started.pose]}
            </p>
            <p className="mt-4 text-xl font-bold">{poseText(t, started.pose)}</p>
          </div>
        )}

        <p className="mt-4 text-xs text-muted">{t("verify.privacy")}</p>
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <input ref={input} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
        <div className="mt-5 flex gap-3">
          {preview ? (
            <>
              <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex-1 rounded-full py-3 font-semibold ring-1 ring-line hover:bg-surface-2">
                {t("verify.retake")}
              </button>
              <button type="button" onClick={send} disabled={busy} className="flex-1 rounded-full bg-[#1d9bf0] py-3 font-semibold text-white hover:bg-[#1a8cd8] disabled:opacity-60">
                {t("verify.send")}
              </button>
            </>
          ) : (
            <button type="button" onClick={() => input.current?.click()} className="flex-1 rounded-full bg-[#1d9bf0] py-3 font-semibold text-white hover:bg-[#1a8cd8]">
              📸 {t("verify.takeSelfie")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
