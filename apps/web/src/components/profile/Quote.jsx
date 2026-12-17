// apps/web/src/components/profile/Quote.jsx
// What a like pointed at: a prompt with its answer, or a photo. Used in the comment dialog, Likes You and chat.
"use client";
/* eslint-disable @next/next/no-img-element */

import { useT } from "@/lib/i18n-client";

export function Quote({ quote, small = false, className = "" }) {
  const t = useT();
  if (quote?.photo) return <img src={quote.photo} alt="" className={`rounded-2xl object-cover ${small ? "h-24 w-20" : "h-40 w-32"} ${className}`} />;
  if (!quote?.prompt) return null;
  return (
    <div className={`rounded-2xl bg-tint px-4 py-3 ring-1 ring-line ${className}`}>
      <p className="text-xs font-semibold text-rose">{t(`prompt.${quote.prompt}`)}</p>
      <p className={`mt-1 font-semibold leading-snug text-ink ${small ? "line-clamp-2 text-sm" : "text-lg"}`}>{quote.answer}</p>
    </div>
  );
}
