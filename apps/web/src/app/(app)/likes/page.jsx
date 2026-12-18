// apps/web/src/app/(app)/likes/page.jsx
// Likes You: everyone who liked you and is waiting for an answer. Super likes first.
"use client";
/* eslint-disable @next/next/no-img-element */

import { activeRecently, presenceKey } from "@qup-dating/shared/realtime";
import { VerifiedBadge } from "@/components/profile/VerifiedBadge";
import { useEffect, useState } from "react";
import { GOALS } from "@qup-dating/shared/profile-options";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useRealtime, useRealtimeContext } from "@/lib/realtime";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { HeartIcon, StarIcon, XIcon } from "@/components/profile/icons";
import { Quote } from "@/components/profile/Quote";

export default function LikesPage() {
  const t = useT();
  const realtime = useRealtimeContext();
  const [people, setPeople] = useState(null);
  const [open, setOpen] = useState(null); // person shown in the dialog
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false); // the list couldn't be loaded: say so, don't show "empty"

  const load = () =>
    api
      .likesReceived()
      .then((r) => (setPeople(r.people), setFailed(false)))
      .catch(() => (setPeople([]), setFailed(true)));
  useEffect(() => {
    load();
  }, []);
  useRealtime("like:new", load);

  const answer = async (person, action) => {
    setOpen(null);
    setExpanded(false);
    setPeople((list) => list.filter((p) => p.id !== person.id));
    realtime?.refreshLikes?.();
    const res = await (action === "like" ? api.like(person.id) : api.pass(person.id)).catch(() => null);
    if (res?.matched) realtime?.celebrate(res);
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">{t("likes.title")}</h1>
        <p className="mt-1 text-ink-soft">{t("likes.subtitle")}</p>
      </header>

      {!people && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-3xl bg-tint" />
          ))}
        </div>
      )}

      {people?.length === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-3xl bg-surface px-6 py-16 text-center shadow-sm ring-1 ring-line">
          <span className="flex size-16 items-center justify-center rounded-full bg-tint text-rose">
            <HeartIcon className="size-8" />
          </span>
          <p className="max-w-xs text-ink-soft">{failed ? t("errors.generic") : t("likes.empty")}</p>
          {failed && (
            <button onClick={load} className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
              {t("verify.tryAgain")}
            </button>
          )}
        </div>
      )}

      {people?.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {people.map((p) => (
            <li key={p.id} className="group relative aspect-[3/4] overflow-hidden rounded-3xl bg-plum shadow-sm">
              <button onClick={() => setOpen(p)} className="absolute inset-0 text-start" aria-label={`${p.name}, ${p.age}`}>
                <img src={p.photos[0]} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                <span className="absolute inset-0 bg-linear-to-t from-black/80 via-black/10 to-transparent" />
                {p.superLike && (
                  <span className="absolute start-3 top-3 flex items-center gap-1 rounded-full bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white shadow">
                    <StarIcon className="size-3.5" /> {t("swipe.superLike")}
                  </span>
                )}
                <span className="absolute inset-x-3 bottom-14 text-white">
                  <span className="flex items-center gap-1.5 text-xl font-bold leading-tight">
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
                  {p.quote || p.comment ? (
                    <span className="mt-1 block truncate rounded-full bg-white/20 px-2.5 py-1 text-xs font-medium backdrop-blur">
                      💬 {p.comment || t(p.quote?.photo ? "likes.likedPhoto" : "likes.likedPrompt")}
                    </span>
                  ) : (
                    p.goal && (
                      <span className="mt-0.5 block truncate text-sm text-white/80">
                        {GOALS[p.goal]} {t(`goal.${p.goal}`)}
                      </span>
                    )
                  )}
                </span>
              </button>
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
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-black/75 p-4 backdrop-blur-sm" onClick={() => setOpen(null)} role="dialog" aria-modal="true">
          {(open.quote || open.comment) && (
            <div className="pop-in w-full max-w-[420px] rounded-3xl bg-surface p-4 text-ink shadow-xl ring-1 ring-line" onClick={(e) => e.stopPropagation()}>
              <p className="text-sm font-semibold text-muted">{t(open.quote?.photo ? "likes.likedPhoto" : "likes.likedPrompt")}</p>
              <div className="mt-2 flex items-start gap-3">
                <Quote quote={open.quote} small className="min-w-0 flex-1" />
              </div>
              {open.comment && <p className="mt-3 rounded-2xl rounded-es-md bg-linear-to-br from-[#ff4f86] to-[#ec1c5c] px-4 py-2.5 text-white">{open.comment}</p>}
            </div>
          )}
          <div className="card-size relative" onClick={(e) => e.stopPropagation()}>
            <ProfileCard person={open} expanded={expanded} onExpand={setExpanded} />
          </div>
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
        </div>
      )}
    </div>
  );
}
