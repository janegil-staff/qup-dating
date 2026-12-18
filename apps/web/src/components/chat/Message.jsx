// apps/web/src/components/chat/Message.jsx
// One chat message: text bubble, photo or GIF, with reactions underneath.
// Double-click for ❤️; the smiley (shown on hover) opens the reaction menu, which also lets you delete your own messages
// (for both). The menu stays open until you pick something, click elsewhere or press Escape. A photo the check thinks may contain nudity is blurred for
// the person it was sent to, until they choose to see it (and they can report it right there).
"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { REACTIONS } from "@qup-dating/shared/schemas";
import { callLogText } from "@qup-dating/shared/realtime";
import { CallIcon } from "@/components/call/CallIcons";
import { useT } from "@/lib/i18n-client";
import { Quote } from "@/components/profile/Quote";

export function Message({ m, time, onReact, onDelete, onOpenPhoto, otherName = "", onReportPhoto }) {
  const t = useT();
  const [picking, setPicking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const root = useRef(null);
  const close = () => (setPicking(false), setConfirming(false));

  // Moving the mouse to the menu shouldn't close it: only a click outside it, or Escape
  useEffect(() => {
    if (!picking) return;
    const outside = (e) => !root.current?.contains(e.target) && close();
    const escape = (e) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [picking]);
  const [revealed, setRevealed] = useState(false);
  const hidden = m.kind === "photo" && m.media?.sensitive && !m.mine && !revealed;
  const mineReaction = m.reactions?.find((r) => r.mine)?.emoji ?? null;
  const react = (emoji) => {
    setPicking(false);
    onReact(m, mineReaction === emoji ? null : emoji);
  };

  if (m.kind === "call") return <CallLine m={m} time={time} />;
  if (m.deleted) return <DeletedLine m={m} time={time} />;

  const media = m.kind === "photo" || m.kind === "gif";
  const ratio = media && m.media ? `${m.media.width} / ${m.media.height}` : undefined;

  return (
    <div className={`group relative flex max-w-[75%] flex-col ${m.mine ? "items-end self-end" : "items-start self-start"}`} ref={root}>
      {m.kind === "reply" && m.quote && (
        <div className={`mb-1 flex items-center gap-2 ${m.mine ? "flex-row-reverse" : ""}`}>
          <Quote quote={m.quote} small className={m.quote.photo ? "" : "max-w-64"} />
          {!m.text && <span className="text-2xl" aria-hidden>❤️</span>}
        </div>
      )}
      <div className={`flex items-center gap-1.5 ${m.mine ? "flex-row-reverse" : ""}`}>
        {m.kind === "reply" && !m.text ? null : hidden ? (
          <div className="relative overflow-hidden rounded-3xl bg-surface-2 shadow-sm ring-1 ring-line" style={{ aspectRatio: ratio, width: Math.min(280, m.media?.width ?? 280) }}>
            <img src={m.media?.url} alt="" className="h-full w-full scale-110 object-cover blur-2xl" loading="lazy" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 p-4 text-center text-white">
              <span aria-hidden="true" className="text-2xl">
                ⊘
              </span>
              <p className="text-sm font-semibold">{t("chat.sensitive")}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRevealed(true)} className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-semibold text-[#2d0a24] hover:bg-white">
                  {t("chat.tapToView")}
                </button>
                {onReportPhoto && (
                  <button type="button" onClick={onReportPhoto} className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-red-700">
                    {t("safety.report")}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : media ? (
          <button
            type="button"
            title={time}
            onClick={() => m.kind === "photo" && onOpenPhoto(m.media.url)}
            onDoubleClick={() => react("❤️")}
            className={`block overflow-hidden rounded-3xl bg-surface-2 shadow-sm ring-1 ring-line ${m.kind === "photo" ? "cursor-zoom-in" : "cursor-default"}`}
            style={{ aspectRatio: ratio, width: Math.min(280, m.media?.width ?? 280) }}
          >
            <img src={m.media?.url} alt={m.kind === "photo" ? t("chat.photo") : "GIF"} className="h-full w-full object-cover" loading="lazy" />
          </button>
        ) : (
          <p
            title={time}
            onDoubleClick={() => react("❤️")}
            className={`whitespace-pre-wrap break-words px-4 py-2.5 text-[15px] leading-snug select-text ${
              m.mine
                ? "rounded-3xl rounded-ee-lg bg-gradient-to-br from-[#ff4f86] to-[#ec1c5c] text-white shadow-[0_6px_16px_-8px_rgba(236,28,92,0.7)]"
                : "rounded-3xl rounded-es-lg bg-surface text-ink shadow-sm ring-1 ring-line"
            }`}
          >
            {m.text}
          </p>
        )}
        <button
          type="button"
          onClick={() => (setPicking(!picking), setConfirming(false))}
          aria-label={t("chat.react")}
          aria-expanded={picking}
          className={`flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 ${picking ? "opacity-100" : "opacity-0"}`}
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
          </svg>
        </button>
      </div>

      {picking && confirming && (
        <div role="alertdialog" aria-label={t("chat.deleteConfirm")} className={`pop-in absolute -top-14 z-10 flex items-center gap-2 whitespace-nowrap rounded-full bg-surface p-1.5 ps-4 shadow-xl ring-1 ring-line ${m.mine ? "end-0" : "start-0"}`}>
          <span className="text-sm font-medium text-ink">{t("chat.deleteConfirm")}</span>
          <button type="button" onClick={close} className="rounded-full px-3 py-1.5 text-sm font-medium text-ink-soft hover:bg-tint">
            {t("account.cancel")}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => (close(), onDelete(m))}
            className="rounded-full bg-red-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-red-700"
          >
            {t("chat.delete")}
          </button>
        </div>
      )}
      {picking && !confirming && (
        <div role="menu" className={`pop-in absolute -top-12 z-10 flex gap-0.5 rounded-full bg-surface p-1 shadow-xl ring-1 ring-line ${m.mine ? "end-0" : "start-0"}`}>
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              role="menuitem"
              onClick={() => react(emoji)}
              className={`flex size-9 items-center justify-center rounded-full text-xl transition hover:scale-125 ${mineReaction === emoji ? "bg-tint" : ""}`}
            >
              {emoji}
            </button>
          ))}
          {m.mine && onDelete && (
            <>
              <span className="mx-0.5 my-1.5 w-px bg-line" aria-hidden />
              <button
                role="menuitem"
                onClick={() => setConfirming(true)}
                aria-label={t("chat.delete")}
                title={t("chat.delete")}
                className="flex size-9 items-center justify-center rounded-full text-muted transition hover:bg-rose/10 hover:text-rose"
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                </svg>
              </button>
            </>
          )}
        </div>
      )}

      {m.kind === "photo" && m.media?.sensitive && m.mine && otherName && (
        <p className="mt-1 text-xs text-muted">{t("chat.sensitiveMine", { name: otherName })}</p>
      )}

      {m.reactions?.length > 0 && (
        <div className={`-mt-2 flex gap-0.5 ${m.mine ? "me-3" : "ms-3"}`}>
          {m.reactions.map((r, i) => (
            <button
              key={i}
              type="button"
              onClick={() => r.mine && react(r.emoji)}
              className={`pop-in rounded-full bg-surface px-1.5 py-0.5 text-sm shadow ring-1 ${r.mine ? "ring-brand-500/50" : "ring-line"}`}
            >
              {r.emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Where a deleted message was: "Message deleted", on the sender's side. */
function DeletedLine({ m, time }) {
  const t = useT();
  return (
    <p
      title={time}
      className={`flex max-w-[75%] items-center gap-1.5 px-4 py-2.5 text-sm italic text-muted ring-1 ring-line ${
        m.mine ? "self-end rounded-3xl rounded-ee-lg" : "self-start rounded-3xl rounded-es-lg"
      }`}
    >
      <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="8.5" />
        <path d="m6 6 12 12" />
      </svg>
      {t("chat.deleted")}
    </p>
  );
}

/** A video call in the chat: "Video call · 3:25", or missed / declined. Missed calls to you are in rose. */
function CallLine({ m, time }) {
  const t = useT();
  const [key, values] = callLogText(m.call);
  const missed = m.call?.status !== "answered";
  return (
    <p className="flex items-center gap-2 self-center rounded-full bg-surface px-4 py-2 text-sm font-medium shadow-sm ring-1 ring-line">
      <span className={`grid size-7 place-items-center rounded-full ${missed && !m.mine ? "bg-rose/15 text-rose" : "bg-tint text-ink-soft"}`}>
        <CallIcon name={missed ? "cameraOff" : "video"} className="size-4" />
      </span>
      <span className={missed && !m.mine ? "text-rose" : "text-ink"}>{t(key, values)}</span>
      <span className="text-xs font-normal text-muted">{time}</span>
    </p>
  );
}
