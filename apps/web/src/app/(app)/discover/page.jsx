// apps/web/src/app/(app)/discover/page.jsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { Avatar } from "@/components/Avatar";
import { useMe } from "@/lib/me";

export default function DiscoverPage() {
  const t = useT();
  const { me, setMe } = useMe();
  const [people, setPeople] = useState(null);
  const [match, setMatch] = useState(null); // { matchId, person }

  const load = () => api.discover().then((r) => setPeople(r.people)).catch(() => setPeople([]));

  useEffect(() => {
    // Ask for the location once so "near me" works
    if (!me.hasLocation && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          const { user } = await api.updateLocation({ lat: coords.latitude, lng: coords.longitude });
          setMe(user);
          load();
        },
        () => load()
      );
    } else load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const person = people?.[0];
  const next = () => setPeople((p) => p.slice(1));

  const decide = async (action) => {
    try {
      const res = action === "like" ? await api.like(person.id) : await api.pass(person.id);
      if (res.matched) setMatch(res);
    } catch {}
    next();
  };
  const block = () => api.block(person.id).catch(() => {}).then(next);
  const report = () => api.report(person.id, "other").catch(() => {}).then(next);

  if (!people) return <p className="py-20 text-center text-slate-400">…</p>;

  return (
    <div className="mx-auto max-w-sm space-y-4">
      {!me.photos?.length && (
        <Link href="/profile" className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow ring-1 ring-brand-100 hover:ring-brand-500">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xl text-brand-600">+</span>
          <span className="flex-1 text-sm text-slate-700">{t("photos.needOne")}</span>
          <span className="text-sm font-semibold text-brand-600">{t("photos.add")}</span>
        </Link>
      )}
      {person ? (
        <article className="overflow-hidden rounded-3xl bg-white shadow-xl">
          <div className="aspect-[3/4]">
            <Avatar person={person} size="lg" />
          </div>
          <div className="space-y-2 p-5">
            <h2 className="text-2xl font-bold">
              {person.name}, {person.age}
            </h2>
            {person.distanceKm != null && <p className="text-sm text-slate-500">{t("profile.distanceAway", { km: person.distanceKm })}</p>}
            {person.bio && <p className="text-slate-700">{person.bio}</p>}
            <div className="flex gap-3 pt-3">
              <button onClick={() => decide("pass")} className="flex-1 rounded-full border border-slate-200 py-3 font-semibold hover:bg-slate-50">
                ✕ {t("swipe.pass")}
              </button>
              <button onClick={() => decide("like")} className="flex-1 rounded-full bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700">
                ♥ {t("swipe.like")}
              </button>
            </div>
            <div className="flex justify-center gap-4 pt-1 text-xs text-slate-400">
              <button onClick={report} className="hover:text-red-600">{t("safety.report")}</button>
              <button onClick={block} className="hover:text-red-600">{t("safety.block")}</button>
            </div>
          </div>
        </article>
      ) : (
        <p className="rounded-3xl bg-white p-8 text-center text-slate-500 shadow">{t("swipe.empty")}</p>
      )}

      {match && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-brand-900/80 p-6" onClick={() => setMatch(null)}>
          <div className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="text-3xl font-extrabold text-brand-600">{t("swipe.itsAMatch")}</p>
            <p className="text-slate-600">{t("swipe.matchWith", { name: match.person.name })}</p>
            <Link href={`/matches/${match.matchId}`} className="block rounded-full bg-brand-600 py-3 font-semibold text-white">
              {t("chat.send")} →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
