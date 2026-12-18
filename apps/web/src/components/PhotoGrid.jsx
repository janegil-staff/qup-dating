// apps/web/src/components/PhotoGrid.jsx
"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { uploadPhoto } from "@qup-dating/shared/api";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useRealtime } from "@/lib/realtime";

const MAX = 6;

// Up to 6 photos. Click or drop files on an empty slot to upload, drag photos to reorder,
// the first one is the main photo. New photos are checked automatically: until then (or if they break the photo
// rules) others don't see them, and they show "Being checked" or "Not shown" here.
export function PhotoGrid({ me, setMe }) {
  const t = useT();
  const input = useRef(null);
  const [busy, setBusy] = useState(0); // photos still uploading
  const [error, setError] = useState("");
  const [dragFrom, setDragFrom] = useState(null);
  const [notice, setNotice] = useState(""); // after an upload the check held back
  const photos = me.photos ?? [];
  const statusOf = (i) => me.photoStatus?.[i] ?? "ok";

  const run = async (fn) => {
    setError("");
    try {
      const result = await fn();
      setMe(result.user);
      return result;
    } catch (err) {
      setError(t(errorKey(err)));
    }
  };

  // A moderator allowed or removed a held photo
  useRealtime("profile:changed", () => api.me().then((r) => setMe(r.user)).catch(() => {}));

  const upload = async (files) => {
    const images = [...files].filter((f) => f.type.startsWith("image/")).slice(0, MAX - photos.length);
    if (!images.length) return;
    setBusy(images.length);
    setNotice("");
    for (const file of images) {
      const result = await run(() => uploadPhoto(api, file));
      if (result?.check?.status === "rejected") setNotice(t("photos.rejectedText"));
      else if (result?.check?.status === "review") setNotice((n) => n || t("photos.checkingText"));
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
              className="group relative aspect-[3/4] cursor-grab overflow-hidden rounded-2xl bg-tint shadow-sm active:cursor-grabbing"
            >
              <img src={url} alt="" className={`size-full object-cover ${statusOf(i) === "rejected" ? "blur-md" : ""}`} draggable={false} />
              {statusOf(i) !== "ok" && (
                <>
                  <span className={`absolute inset-0 ${statusOf(i) === "rejected" ? "bg-red-900/55" : "bg-black/40"}`} />
                  <span
                    className={`absolute inset-x-2 top-2 flex items-center justify-center gap-1 rounded-full px-2 py-1 text-center text-xs font-semibold text-white ${
                      statusOf(i) === "rejected" ? "bg-red-600" : "bg-black/60 backdrop-blur"
                    }`}
                  >
                    <span aria-hidden="true">{statusOf(i) === "rejected" ? "⊘" : "⏳"}</span>
                    {statusOf(i) === "rejected" ? t("photos.notShown") : t("photos.checking")}
                  </span>
                </>
              )}
              {i === 0 && statusOf(i) === "ok" && (
                <span className="absolute start-2 top-2 rounded-full bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white">{t("photos.main")}</span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                {i > 0 && (
                  <button type="button" onClick={() => move(i, 0)} className="rounded-full bg-surface/90 px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface">
                    {t("photos.makeMain")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => run(() => api.deletePhoto(i))}
                  className="rounded-full bg-surface/90 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-surface"
                >
                  {t("photos.delete")}
                </button>
              </div>
            </div>
          ) : i < firstEmpty ? (
            <div key={`busy-${i}`} className="flex aspect-[3/4] items-center justify-center rounded-2xl bg-tint text-sm text-brand-700">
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
              className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-brand-500/40 bg-surface text-brand-600 transition hover:border-brand-500 hover:bg-tint disabled:opacity-50"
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
      {notice && <p className="rounded-2xl bg-tint px-4 py-3 text-sm text-ink-soft">{notice}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
