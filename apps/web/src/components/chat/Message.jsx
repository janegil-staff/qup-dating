// apps/web/src/components/chat/Message.jsx
// One chat message: text bubble, photo or GIF, with reactions underneath.
// Double-click for ❤️; hover for the reaction picker.
"use client";
/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import { REACTIONS } from "@qup-dating/shared/schemas";
import { useT } from "@/lib/i18n-client";
import { Quote } from "@/components/profile/Quote";

export function Message({ m, time, onReact, onOpenPhoto }) {
  const t = useT();
  const [picking, setPicking] = useState(false);
  const mineReaction = m.reactions?.find((r) => r.mine)?.emoji ?? null;
  const react = (emoji) => {
    setPicking(false);
    onReact(m, mineReaction === emoji ? null : emoji);
  };

  const media = m.kind === "photo" || m.kind === "gif";
  const ratio = media && m.media ? `${m.media.width} / ${m.media.height}` : undefined;

  return (
    <div className={`group relative flex max-w-[75%] flex-col ${m.mine ? "items-end self-end" : "items-start self-start"}`} onMouseLeave={() => setPicking(false)}>
      {m.kind === "reply" && m.quote && (
        <div className={`mb-1 flex items-center gap-2 ${m.mine ? "flex-row-reverse" : ""}`}>
          <Quote quote={m.quote} small className={m.quote.photo ? "" : "max-w-64"} />
          {!m.text && <span className="text-2xl" aria-hidden>❤️</span>}
        </div>
      )}
      <div className={`flex items-center gap-1.5 ${m.mine ? "flex-row-reverse" : ""}`}>
        {m.kind === "reply" && !m.text ? null : media ? (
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
          onClick={() => setPicking(!picking)}
          aria-label={t("chat.react")}
          aria-expanded={picking}
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted opacity-0 transition hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
          </svg>
        </button>
      </div>

      {picking && (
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
        </div>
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
