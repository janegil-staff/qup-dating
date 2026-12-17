// apps/web/src/app/(app)/picks/page.jsx
// Today's picks: a few people who fit you best, each with why. The same all day; new ones at midnight (UTC).
"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useEffect, useState } from "react";
import { activeRecently, presenceKey } from "@qup-dating/shared/realtime";
import { pickReason } from "@qup-dating/shared/profile-options";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useRealtimeContext } from "@/lib/realtime";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { VerifiedBadge } from "@/components/profile/VerifiedBadge";
import { HeartIcon, SparklesIcon, StarIcon, XIcon } from "@/components/profile/icons";

const HOUR = 3600e3;

export default function PicksPage() {
  const t = useT();
  const { me } = useMe();
  const realtime = useRealtimeContext();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    api.picks().then(setData).catch(() => setData({ picks: [] }));
  }, []);

  const answer = async (person, action) => {
    setOpen(null);
    setExpanded(false);
    setData((d) => ({ ...d, picks: d.picks.map((p) => (p.id === person.id ? { ...p, decided: action } : p)) }));
    const res = await (action === "like" ? api.like(person.id) : api.pass(person.id)).catch(() => null);
    realtime?.refreshLikes?.();
    if (res?.matched) realtime?.celebrate(res);
  };

  const left = data?.nextAt ? Date.parse(data.nextAt) - Date.now() : null;
  const needsMore = me && !me.interests?.length && !me.goal;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight text-ink">
            <SparklesIcon className="size-7 text-rose" />
            {t("picks.title")}
          </h1>
          <p className="mt-1 max-w-md text-ink-soft">{t("picks.subtitle")}</p>
        </div>
        {left != null && left > 0 && (
          <p className="rounded-full bg-tint px-3 py-1.5 text-sm font-medium text-ink-soft tabular-nums">
            {left < HOUR ? t("picks.newSoon") : t("picks.newIn", { hours: Math.floor(left / HOUR) })}
          </p>
        )}
      </header>

      {needsMore && (
        <Link href="/profile" className="flex items-center gap-3 rounded-2xl bg-surface p-4 text-sm text-ink-soft ring-1 ring-line hover:ring-rose/40">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tint text-lg">💡</span>
          {t("picks.tip")}
        </Link>
      )}

      {!data && (
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-3xl bg-tint" />
          ))}
        </div>
      )}

      {data?.picks.length === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-3xl bg-surface px-6 py-16 text-center shadow-sm ring-1 ring-line">
          <span className="flex size-16 items-center justify-center rounded-full bg-tint text-rose">
            <SparklesIcon className="size-8" />
          </span>
          <p className="max-w-xs text-ink-soft">{t("picks.empty")}</p>
        </div>
      )}

      {data?.picks.length > 0 && (
        <ul className="grid grid-cols-2 gap-3">
          {data.picks.map((p) => (
            <li key={p.id} className="group relative aspect-[3/4] overflow-hidden rounded-3xl bg-plum shadow-sm">
              <button onClick={() => setOpen(p)} className="absolute inset-0 text-start" aria-label={`${p.name}, ${p.age}`}>
                <img
                  src={p.photos[0]}
                  alt=""
                  className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${p.decided === "pass" ? "opacity-45 grayscale" : ""}`}
                />
                <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/10 to-transparent" />
                {p.superLikedMe && !p.decided && (
                  <span className="absolute start-3 top-3 flex items-center gap-1 rounded-full bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white shadow">
                    <StarIcon className="size-3.5" /> {t("swipe.superLike")}
                  </span>
                )}
                <span className={`absolute inset-x-3 text-white ${p.decided ? "bottom-4" : "bottom-14"}`}>
                  <span className="flex flex-wrap gap-1.5">
                    {p.reasons.map(pickLabel(t)).filter(Boolean).map((r, i) => (
                      // phones show the best reason only, so the photo stays visible
                      <span key={r.text} className={`max-w-full truncate rounded-full bg-white/20 px-2.5 py-1 text-xs font-medium backdrop-blur ${i > 0 ? "hidden sm:inline-block" : ""}`}>
                        <span aria-hidden="true">{r.icon}</span> {r.text}
                      </span>
                    ))}
                  </span>
                  <span className="mt-2 flex items-center gap-1.5 text-xl font-bold leading-tight">
                    <span className="truncate">
                      {p.name} <span className="font-light">{p.age}</span>
                    </span>
                    <VerifiedBadge person={p} className="size-5" />
                  </span>
                  {(activeRecently(p) || p.distanceKm != null) && (
                    <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-white/85">
                      {activeRecently(p) && <span className="size-2 shrink-0 rounded-full bg-emerald-400" />}
                      {activeRecently(p) ? t(presenceKey(p)) : null}
                      {activeRecently(p) && p.distanceKm != null && " · "}
                      {p.distanceKm != null && t("profile.distanceAway", { km: p.distanceKm })}
                    </span>
                  )}
                </span>
              </button>
              {p.decided ? (
                <span
                  className={`absolute end-3 top-3 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold shadow ${
                    p.decided === "pass" ? "bg-black/55 text-white/85" : "bg-rose text-white"
                  }`}
                >
                  {p.decided === "pass" ? <XIcon className="size-3" /> : <HeartIcon className="size-3.5" />}
                  {t(p.decided === "pass" ? "picks.passed" : "picks.liked")}
                </span>
              ) : (
                <div className="absolute inset-x-3 bottom-3 flex gap-2">
                  <button
                    onClick={() => answer(p, "pass")}
                    className="flex h-9 flex-1 items-center justify-center rounded-full bg-surface/90 text-rose transition hover:bg-surface"
                    aria-label={`${t("swipe.pass")}: ${p.name}`}
                  >
                    <XIcon className="size-4" />
                  </button>
                  <button
                    onClick={() => answer(p, "like")}
                    className="flex h-9 flex-1 items-center justify-center rounded-full bg-linear-to-r from-[#ff5c8a] to-rose text-white transition hover:to-rose-dark"
                    aria-label={`${t("swipe.like")}: ${p.name}`}
                  >
                    <HeartIcon className="size-5" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-black/75 p-4 backdrop-blur-sm" onClick={() => setOpen(null)} role="dialog" aria-modal="true">
          <div className="card-size relative" onClick={(e) => e.stopPropagation()}>
            <ProfileCard person={open} expanded={expanded} onExpand={setExpanded} />
          </div>
          {!open.decided && (
            <div className="flex gap-6" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => answer(open, "pass")} className="action-button flex size-16 items-center justify-center rounded-full bg-surface text-rose shadow-xl" aria-label={t("swipe.pass")}>
                <XIcon className="size-7" />
              </button>
              <button
                onClick={() => answer(open, "like")}
                className="action-button flex size-16 items-center justify-center rounded-full bg-linear-to-br from-[#ff5c8a] to-rose text-white shadow-xl"
                aria-label={t("swipe.like")}
              >
                <HeartIcon className="size-8" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const pickLabel = (t) => (reason) => pickReason(t, reason);
