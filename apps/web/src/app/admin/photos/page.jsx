// apps/web/src/app/admin/photos/page.jsx
// Photos held by the automatic check: "Not shown" (nudity or gore, very likely against the rules) and "To check"
// (borderline, or the check failed). Allow shows it to others; Remove deletes it and tells the person. Removing
// one photo isn't a ban: for repeated or serious cases, report the person from their profile. English only.
"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/admin/bits";
import { ago, plural } from "@/components/admin/labels";
import { useAdminCounts } from "@/components/admin/counts";

const WHY = {
  nudity: { label: "Nudity", tone: "bg-red-50 text-red-800 ring-red-200" },
  gore: { label: "Gore", tone: "bg-red-50 text-red-800 ring-red-200" },
  suggestive: { label: "Borderline", tone: "bg-amber-50 text-amber-800 ring-amber-200" },
  checkFailed: { label: "Check failed", tone: "bg-slate-100 text-slate-700 ring-slate-200" },
};

const percent = (v) => (typeof v === "number" ? `${Math.round(v * 100)}%` : "–");

export default function PhotosPage() {
  const refreshCounts = useAdminCounts();
  const [list, setList] = useState(null);
  const [selected, setSelected] = useState(null); // url
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    const l = await api.adminPhotos();
    setList(l);
    return l;
  }, []);

  useEffect(() => {
    load().catch(() => setError("The queue couldn't be loaded. Is the API running?"));
  }, [load]);

  const photos = list?.photos ?? [];
  const photo = photos.find((p) => p.url === selected) ?? photos[0];

  async function decide(action) {
    setBusy(true);
    setError(null);
    const at = photos.findIndex((p) => p.url === photo.url);
    try {
      await api.adminPhotoDecision(photo.userId, photo.url, action);
      setNotice(action === "allow" ? `${photo.name}'s photo is shown now.` : `${photo.name}'s photo was removed. They got a notification.`);
    } catch (err) {
      setError(err.status === 409 || err.status === 404 ? "Someone else already decided on this one." : "That didn't work. Try again.");
    }
    const next = await load().catch(() => null);
    const rest = next?.photos ?? [];
    setSelected(rest[Math.min(at, rest.length - 1)]?.url ?? null);
    refreshCounts();
    setBusy(false);
  }

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-5">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h1 className="text-xl font-bold tracking-tight">Photos</h1>
        {list && <p className="text-sm text-slate-600">{list.total ? `${plural(list.total, "photo")} held by the automatic check, oldest first` : "Nothing held"}</p>}
      </div>

      {!list && !error && <p className="py-20 text-center text-slate-400">Loading…</p>}
      {list && !photos.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          When the automatic check holds back a new profile photo, it shows up here. Until then, others don't see it.
        </div>
      )}
      {error && !photo && <p className="py-10 text-center text-red-700">{error}</p>}

      {photo && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <aside className="order-2 lg:order-1">
            <Card title="Held" aside={plural(list.total, "photo")}>
              <ul className="max-h-[calc(100dvh-14rem)] divide-y divide-slate-100 overflow-y-auto">
                {photos.map((p) => (
                  <li key={p.url}>
                    <button
                      onClick={() => setSelected(p.url)}
                      aria-current={p.url === photo.url}
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-slate-50 ${p.url === photo.url ? "bg-sky-50" : ""}`}
                    >
                      <img src={p.url} alt="" className={`size-10 shrink-0 rounded-xl object-cover ${p.status === "rejected" ? "blur-sm" : ""}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {p.name}
                          {p.age ? `, ${p.age}` : ""}
                        </span>
                        <span className="block text-xs text-slate-500">checked {ago(p.checkedAt)}</span>
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${(WHY[p.reason] ?? WHY.checkFailed).tone}`}>{(WHY[p.reason] ?? WHY.checkFailed).label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>

          <section className="order-1 space-y-4 lg:order-2">
            <div className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <Card title={photo.status === "rejected" ? "Not shown to others" : "To check"} aside={`${photo.name}${photo.age ? `, ${photo.age}` : ""} · joined ${ago(photo.joinedAt)}${photo.verified ? " · verified" : ""}`}>
                <div className="space-y-3 p-3">
                  <img src={photo.url} alt={`Photo from ${photo.name}`} className="max-h-[60dvh] w-full rounded-xl bg-slate-100 object-contain" />
                  <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                    {[
                      ["Explicit", photo.scores?.explicit],
                      ["Very suggestive", photo.scores?.suggestive],
                      ["Gore", photo.scores?.gore],
                    ].map(([label, v]) => (
                      <div key={label} className="rounded-xl bg-slate-50 px-2 py-2 ring-1 ring-slate-200">
                        <dt className="text-slate-500">{label}</dt>
                        <dd className="text-base font-semibold tabular-nums">{percent(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </Card>
              <Card title="Their other photos" aside={plural(photo.others.length, "photo")}>
                <div className="grid grid-cols-2 gap-2 p-3">
                  {photo.others.length ? (
                    photo.others.map((src) => <img key={src} src={src} alt="" className="aspect-[3/4] w-full rounded-xl object-cover" />)
                  ) : (
                    <p className="col-span-2 py-10 text-center text-sm text-slate-500">No other photos.</p>
                  )}
                </div>
              </Card>
            </div>

            <Card title="Decision">
              <div className="flex flex-wrap items-center gap-2 p-4">
                <button disabled={busy} onClick={() => decide("allow")} className="rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                  Allow
                </button>
                <button disabled={busy} onClick={() => decide("remove")} className="rounded-xl px-5 py-2.5 font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-50">
                  Remove
                </button>
              </div>
              <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
                Allow: others see it from now on. Remove: it's deleted and they're told it broke the photo rules. For something serious, also report
                the person, so a ban is possible.
              </p>
              {error && <p className="px-4 pb-3 text-sm font-medium text-red-700">{error}</p>}
            </Card>
          </section>
        </div>
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        {notice && <p className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg">{notice}</p>}
      </div>
    </main>
  );
}
