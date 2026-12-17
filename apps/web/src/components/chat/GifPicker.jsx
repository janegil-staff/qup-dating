// apps/web/src/components/chat/GifPicker.jsx
// GIF search above the message box. Trending first; search as you type. GIFs come from KLIPY.
"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";

export function GifPicker({ onPick, onClose }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [gifs, setGifs] = useState(null);

  useEffect(() => {
    let live = true;
    setGifs(null);
    const timer = setTimeout(() => {
      api
        .gifs(q.trim())
        .then((r) => live && setGifs(r.gifs))
        .catch(() => live && setGifs([]));
    }, q ? 350 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);

  return (
    <div className="pop-in border-t border-line bg-surface p-3" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="flex items-center gap-2">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("chat.searchGifs")}
          className="flex-1 rounded-full bg-tint px-4 py-2.5 text-sm outline-none ring-brand-500/30 focus:ring-4"
        />
        <button type="button" onClick={onClose} className="rounded-full px-3 py-2 text-sm font-medium text-muted hover:text-ink" aria-label={t("swipe.close")}>
          ✕
        </button>
      </div>
      <div className="mt-3 h-60 overflow-y-auto">
        {!gifs && <div className="grid grid-cols-3 gap-1.5">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-2" />)}</div>}
        {gifs?.length === 0 && <p className="py-10 text-center text-sm text-muted">{t("chat.noGifs")}</p>}
        {gifs?.length > 0 && (
          <div className="columns-3 gap-1.5">
            {gifs.map((g) => (
              <button key={g.id} type="button" onClick={() => onPick(g)} className="mb-1.5 block w-full overflow-hidden rounded-xl bg-surface-2 transition hover:opacity-80" style={{ aspectRatio: `${g.preview.width} / ${g.preview.height}` }}>
                <img src={g.preview.url} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="mt-1.5 text-end text-[10px] font-semibold tracking-wide text-muted">KLIPY</p>
    </div>
  );
}
