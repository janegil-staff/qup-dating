// apps/web/src/components/PhotoGrid.jsx
"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { uploadPhoto } from "@qup-dating/shared/api";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";

const MAX = 6;

// Up to 6 photos. Click or drop files on an empty slot to upload, drag photos to reorder,
// the first one is the main photo.
export function PhotoGrid({ me, setMe }) {
  const t = useT();
  const input = useRef(null);
  const [busy, setBusy] = useState(0); // photos still uploading
  const [error, setError] = useState("");
  const [dragFrom, setDragFrom] = useState(null);
  const photos = me.photos ?? [];

  const run = async (fn) => {
    setError("");
    try {
      const { user } = await fn();
      setMe(user);
    } catch (err) {
      setError(t(errorKey(err)));
    }
  };

  const upload = async (files) => {
    const images = [...files].filter((f) => f.type.startsWith("image/")).slice(0, MAX - photos.length);
    if (!images.length) return;
    setBusy(images.length);
    for (const file of images) {
      await run(() => uploadPhoto(api, file));
      setBusy((n) => n - 1);
    }
  };

  const move = (from, to) => {
    if (from === to) return;
    const order = photos.map((_, i) => i);
    order.splice(to, 0, order.splice(from, 1)[0]);
    run(() => api.orderPhotos(order));
  };

  const slots = Array.from({ length: MAX }, (_, i) => photos[i] ?? null);
  const firstEmpty = photos.length + busy;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{t("photos.title")}</h2>
      <div className="grid grid-cols-3 gap-3">
        {slots.map((url, i) =>
          url ? (
            <div
              key={url}
              draggable
              onDragStart={() => setDragFrom(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null) move(dragFrom, i);
                setDragFrom(null);
              }}
              className="group relative aspect-[3/4] cursor-grab overflow-hidden rounded-2xl bg-brand-100 shadow-sm active:cursor-grabbing"
            >
              <img src={url} alt="" className="size-full object-cover" draggable={false} />
              {i === 0 && (
                <span className="absolute start-2 top-2 rounded-full bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white">{t("photos.main")}</span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                {i > 0 && (
                  <button type="button" onClick={() => move(i, 0)} className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-white">
                    {t("photos.makeMain")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => run(() => api.deletePhoto(i))}
                  className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-white"
                >
                  {t("photos.delete")}
                </button>
              </div>
            </div>
          ) : i < firstEmpty ? (
            <div key={`busy-${i}`} className="flex aspect-[3/4] items-center justify-center rounded-2xl bg-brand-100 text-sm text-brand-700">
              <span className="animate-pulse">{t("photos.uploading")}</span>
            </div>
          ) : (
            <button
              key={`empty-${i}`}
              type="button"
              onClick={() => input.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.length) upload(e.dataTransfer.files);
              }}
              disabled={busy > 0}
              className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-brand-500/40 bg-white text-brand-600 transition hover:border-brand-500 hover:bg-brand-50 disabled:opacity-50"
            >
              <span className="text-3xl leading-none">+</span>
              {i === firstEmpty && <span className="text-xs font-semibold">{t("photos.add")}</span>}
            </button>
          )
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          upload(e.target.files);
          e.target.value = "";
        }}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
