// apps/web/src/components/profile/LikeComment.jsx
// Like one prompt or photo, with an optional comment. Opens from the hearts in the full profile.
"use client";

import { useState } from "react";
import { COMMENT_MAX_LENGTH } from "@qup-dating/shared/schemas";
import { useT } from "@/lib/i18n-client";
import { Quote } from "./Quote";
import { HeartIcon, XIcon } from "./icons";

export function LikeComment({ person, item, onSend, onClose }) {
  const t = useT();
  const [comment, setComment] = useState("");
  const send = (e) => {
    e.preventDefault();
    onSend({ about: item.about, comment: comment.trim() || undefined });
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center" onClick={onClose} role="dialog" aria-modal="true" aria-label={t("swipe.addComment")}>
      <form onSubmit={send} onClick={(e) => e.stopPropagation()} className="pop-in w-full max-w-md rounded-3xl bg-surface p-5 text-ink shadow-2xl ring-1 ring-line">
        <div className="flex items-center gap-3">
          <p className="flex-1 font-semibold">{person.name}</p>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-tint hover:text-ink" aria-label={t("swipe.close")}>
            <XIcon className="size-4" />
          </button>
        </div>
        <Quote quote={item.quote} className="mt-3" />
        <label className="mt-4 block">
          <span className="sr-only">{t("swipe.addComment")}</span>
          <textarea
            autoFocus
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={COMMENT_MAX_LENGTH}
            rows={2}
            placeholder={t("swipe.commentPlaceholder")}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send(e)}
            className="w-full resize-none rounded-2xl bg-tint px-4 py-3 outline-none ring-brand-500/30 placeholder:text-muted focus:ring-4"
          />
        </label>
        <p className="mt-1 text-end text-xs text-muted">
          {comment.length}/{COMMENT_MAX_LENGTH}
        </p>
        <button className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-[#ff5c8a] to-rose py-3.5 font-semibold text-white shadow-[0_10px_24px_-10px_rgba(236,28,92,0.8)] hover:to-rose-dark">
          <HeartIcon className="size-5" /> {t("swipe.sendLike")}
        </button>
      </form>
    </div>
  );
}
