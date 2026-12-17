// apps/web/src/app/(app)/discover/page.jsx
"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useRealtimeContext } from "@/lib/realtime";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { HeartIcon, XIcon } from "@/components/profile/icons";

const LEAVE_MS = 320;

export default function DiscoverPage() {
  const t = useT();
  const { me, setMe } = useMe();
  const realtime = useRealtimeContext();
  const [people, setPeople] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [leaving, setLeaving] = useState(null); // "like" | "pass" while the card flies out
  const busy = useRef(false);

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
  const upNext = people?.[1];

  const next = () => {
    setPeople((p) => p.slice(1));
    setExpanded(false);
    setLeaving(null);
    busy.current = false;
  };

  const decide = useCallback(
    async (action) => {
      if (!person || busy.current) return;
      busy.current = true;
      setLeaving(action);
      const request = (action === "like" ? api.like(person.id) : api.pass(person.id)).catch(() => null);
      await new Promise((r) => setTimeout(r, LEAVE_MS));
      next();
      const res = await request;
      if (res?.matched) realtime?.celebrate(res);
    },
    [person, realtime] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ← pass, → like, ↑ open the profile, ↓ or Esc close it
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.key === "ArrowLeft") decide("pass");
      else if (e.key === "ArrowRight") decide("like");
      else if (e.key === "ArrowUp") setExpanded(true);
      else if (e.key === "ArrowDown" || e.key === "Escape") setExpanded(false);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide]);

  const safety = (fn) => async () => {
    await fn(person.id).catch(() => {});
    next();
  };

  return (
    <div className="discover-stage flex min-h-[calc(100dvh-57px)] flex-col items-center px-4 pb-8 pt-6">
      {!me.photos?.length && (
        <Link
          href="/profile"
          className="mb-4 flex w-full max-w-[420px] items-center gap-3 rounded-2xl bg-white/10 p-3 text-white ring-1 ring-white/20 backdrop-blur hover:bg-white/15"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose text-lg">+</span>
          <span className="flex-1 text-sm">{t("photos.needOne")}</span>
          <span className="text-sm font-semibold text-petal">{t("photos.add")}</span>
        </Link>
      )}

      {!people && <div className="card-size animate-pulse rounded-[28px] bg-white/10" />}

      {people && !person && (
        <div className="card-size flex flex-col items-center justify-center gap-4 rounded-[28px] bg-white/5 p-10 text-center text-white/80 ring-1 ring-white/10">
          <span className="radar" aria-hidden />
          <p className="max-w-xs text-lg">{t("swipe.empty")}</p>
        </div>
      )}

      {person && (
        <>
          <div className="card-size relative">
            {upNext && !expanded && (
              <div className="absolute inset-0 scale-[0.94] opacity-60 blur-[1px] transition-transform" aria-hidden>
                <ProfileCard key={upNext.id} person={upNext} />
              </div>
            )}
            <div key={person.id} className={`card-enter absolute inset-0 ${leaving ? `leave-${leaving}` : ""}`}>
              <ProfileCard
                person={person}
                expanded={expanded}
                onExpand={setExpanded}
                stamp={leaving}
                footer={
                  <div className="flex justify-center gap-6 border-t border-petal px-5 py-5 text-sm text-plum/50">
                    <button onClick={safety((id) => api.report(id, "other"))} className="hover:text-red-700">
                      {t("safety.report")}
                    </button>
                    <button onClick={safety(api.block)} className="hover:text-red-700">
                      {t("safety.block")}
                    </button>
                  </div>
                }
              />
            </div>
          </div>

          <div className="mt-6 flex items-center gap-8">
            <button
              onClick={() => decide("pass")}
              className="action-button flex size-16 items-center justify-center rounded-full bg-white text-rose shadow-[0_10px_30px_-8px_rgba(0,0,0,0.5)]"
              aria-label={t("swipe.pass")}
              title={`${t("swipe.pass")} (←)`}
            >
              <XIcon className="size-7" />
            </button>
            <button
              onClick={() => decide("like")}
              className="action-button flex size-20 items-center justify-center rounded-full bg-linear-to-br from-[#ff5c8a] to-rose text-white shadow-[0_14px_36px_-8px_rgba(236,28,92,0.8)]"
              aria-label={t("swipe.like")}
              title={`${t("swipe.like")} (→)`}
            >
              <HeartIcon className="size-9" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
