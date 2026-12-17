// apps/web/src/app/admin/verifications/page.jsx
// Verification queue: compare the selfie (and the pose asked for) with the profile photos, then approve
// or reject with a reason. The selfie is deleted on the server either way. English only, like all of admin.
"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useState } from "react";
import { VERIFY_POSES } from "@qup-dating/shared/schemas";
import { api } from "@/lib/api";
import { Card } from "@/components/admin/bits";
import { POSES, VERIFY_REJECTIONS, ago, plural } from "@/components/admin/labels";
import { useAdminCounts } from "@/components/admin/counts";

export default function VerificationsPage() {
  const refreshCounts = useAdminCounts();
  const [list, setList] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    const l = await api.adminVerifications();
    setList(l);
    return l;
  }, []);

  useEffect(() => {
    load().catch(() => setError("The queue couldn't be loaded. Is the API running?"));
  }, [load]);

  const people = list?.people ?? [];
  const person = people.find((p) => p.id === selectedId) ?? people[0];

  async function decide(action, reason) {
    setBusy(true);
    setError(null);
    const at = people.findIndex((p) => p.id === person.id);
    try {
      await api.adminVerify(person.id, action, reason);
      setNotice(action === "approve" ? `${person.name} is verified.` : `${person.name}'s selfie was rejected.`);
    } catch (err) {
      setError(err.status === 409 ? "Someone else already reviewed this one." : "That didn't work. Try again.");
    }
    // Straight on to the next one
    const next = await load().catch(() => null);
    const rest = next?.people ?? [];
    setSelectedId(rest[Math.min(at, rest.length - 1)]?.id ?? null);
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
        <h1 className="text-xl font-bold tracking-tight">Verifications</h1>
        {list && <p className="text-sm text-slate-600">{list.total ? `${plural(list.total, "selfie")} waiting, oldest first` : "Nothing waiting"}</p>}
      </div>

      {!list && !error && <p className="py-20 text-center text-slate-400">Loading…</p>}
      {list && !people.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          When someone sends a verification selfie, it shows up here.
        </div>
      )}
      {error && !person && <p className="py-10 text-center text-red-700">{error}</p>}

      {person && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <aside className="order-2 lg:order-1">
            <Card title="Waiting" aside={plural(list.total, "person", "people")}>
              <ul className="max-h-[calc(100dvh-14rem)] divide-y divide-slate-100 overflow-y-auto">
                {people.map((p) => (
                  <li key={p.id}>
                    <button
                      onClick={() => setSelectedId(p.id)}
                      aria-current={p.id === person.id}
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-slate-50 ${p.id === person.id ? "bg-sky-50" : ""}`}
                    >
                      <img src={p.photos[0]} alt="" className="size-10 shrink-0 rounded-xl object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {p.name}, {p.age}
                        </span>
                        <span className="block text-xs text-slate-500">sent {ago(p.submittedAt)}</span>
                      </span>
                      <span className="text-lg" title={POSES[p.pose]}>
                        {VERIFY_POSES[p.pose]}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>

          <section className="order-1 space-y-4 lg:order-2">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-sky-600 px-5 py-3.5 text-white">
              <span className="text-3xl" aria-hidden>
                {VERIFY_POSES[person.pose]}
              </span>
              <p className="flex-1">
                <span className="block text-xs text-sky-100">Asked for</span>
                <span className="text-lg font-semibold">{POSES[person.pose]}</span>
              </p>
              <p className="text-sm text-sky-100">
                {person.name}, {person.age} · joined {ago(person.joinedAt)}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <Card title="Selfie">
                <div className="p-3">
                  {person.selfie ? (
                    <img src={person.selfie} alt={`Selfie from ${person.name}`} className="max-h-[60dvh] w-full rounded-xl bg-slate-100 object-contain" />
                  ) : (
                    <p className="py-16 text-center text-sm text-slate-500">The selfie is missing. Reject it as unclear.</p>
                  )}
                </div>
              </Card>
              <Card title="Profile photos" aside={plural(person.photos.length, "photo")}>
                <div className="grid grid-cols-2 gap-2 p-3">
                  {person.photos.map((src, i) => (
                    <img key={src + i} src={src} alt="" className="aspect-[3/4] w-full rounded-xl object-cover" />
                  ))}
                </div>
              </Card>
            </div>

            <Card title="Decision">
              <div className="flex flex-wrap items-center gap-2 p-4">
                <button disabled={busy} onClick={() => decide("approve")} className="rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                  Approve
                </button>
                <span className="ms-2 me-1 text-sm text-slate-500">or reject:</span>
                {VERIFY_REJECTIONS.map(({ reason, label }) => (
                  <button
                    key={reason}
                    disabled={busy}
                    onClick={() => decide("reject", reason)}
                    className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-50"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
                They get a notification with the reason. The selfie is deleted either way.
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
