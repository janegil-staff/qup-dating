// apps/web/src/app/(app)/discover/page.jsx
// Drag the card: right like, left pass, up super like. Or use the buttons, or ← → on the keyboard.
"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useRealtimeContext } from "@/lib/realtime";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { HeartIcon, PinIcon, SparklesIcon, StarIcon, UndoIcon, XIcon } from "@/components/profile/icons";
import { LikeComment } from "@/components/profile/LikeComment";
import { LocationPicker } from "@/components/LocationPicker";
import { ReportSheet } from "@/components/safety/ReportSheet";

const LEAVE_MS = 320;
const SWIPE = 110; // px to count as a swipe
const STILL = { x: 0, y: 0, dragging: false };

/** Which stamp a drag shows, and how strongly. */
function dragStamp({ x, y }) {
  if (x > 30 && x >= -y) return ["like", Math.min(1, (x - 30) / 80)];
  if (x < -30 && -x >= -y) return ["pass", Math.min(1, (-x - 30) / 80)];
  if (y < -30) return ["superlike", Math.min(1, (-y - 30) / 80)];
  return [null, 0];
}

function flyOut(action, { x, y }) {
  if (action === "like") return `translate(${Math.max(x, 0) + 720}px, ${y}px) rotate(28deg)`;
  if (action === "pass") return `translate(${Math.min(x, 0) - 720}px, ${y}px) rotate(-28deg)`;
  return `translate(${x}px, -1000px) rotate(${x / 18}deg)`;
}

export default function DiscoverPage() {
  const t = useT();
  const { me, setMe } = useMe();
  const realtime = useRealtimeContext();
  const [people, setPeople] = useState(null);
  const [failed, setFailed] = useState(null); // why the people couldn't be loaded: say so, don't show "no more people"
  const [superLeft, setSuperLeft] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [leaving, setLeaving] = useState(null); // "like" | "pass" | "superlike" while the card flies out
  const [drag, setDrag] = useState(STILL);
  const [last, setLast] = useState(null); // { person } of the last swipe, for Undo
  const [toast, setToast] = useState("");
  const [commenting, setCommenting] = useState(null); // { about, quote } while writing a comment on a prompt or photo
  const busy = useRef(false);
  const pointer = useRef(null);
  const dragRef = useRef(STILL);
  const swallowClick = useRef(false);

  const setDragBoth = (d) => {
    dragRef.current = d;
    setDrag(d);
  };

  const load = () => {
    setPeople(null);
    setFailed(null);
    return api
      .discover()
      .then((r) => {
        setPeople(r.people);
        setSuperLeft(r.superLikesLeft ?? null);
      })
      .catch((err) => {
        setPeople([]);
        setFailed(errorKey(err));
      });
  };

  useEffect(() => {
    // Everyone sets where they are once, so people near them can find them (the card below asks)
    if (!me.hasLocation) return;
    load();
    // Location from the browser follows you when you move, without asking again
    if (me.locationSource === "device" && navigator.permissions && "geolocation" in navigator) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((p) => {
          if (p.state !== "granted") return;
          navigator.geolocation.getCurrentPosition(
            ({ coords }) =>
              api
                .updateLocation({ lat: coords.latitude, lng: coords.longitude })
                .then(({ user }) => setMe(user))
                .catch(() => {}),
            () => {},
            { enableHighAccuracy: false, maximumAge: 30 * 60 * 1000 }
          );
        })
        .catch(() => {});
    }
  }, [me.hasLocation]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const person = people?.[0];
  const upNext = people?.[1];
  const lastCard = people?.length === 1; // the API sends 20 at a time: get more after this one

  const next = () => {
    setPeople((p) => p.slice(1));
    setExpanded(false);
    setLeaving(null);
    setDragBoth(STILL);
    busy.current = false;
  };

  const decide = useCallback(
    async (action, extra = {}) => {
      if (!person || busy.current) return;
      if (action === "superlike" && superLeft === 0) {
        setToast(t("errors.superLikeLimit"));
        setDragBoth(STILL);
        return;
      }
      busy.current = true;
      setLeaving(action);
      const call = action === "like" ? api.like : action === "superlike" ? api.superLike : api.pass;
      const request = call(person.id, extra).catch((error) => ({ error }));
      await new Promise((r) => setTimeout(r, LEAVE_MS));
      const decided = person;
      next();
      const res = await request;
      if (res?.error) {
        // e.g. the super likes ran out on another device: put the card back
        setPeople((p) => [decided, ...p]);
        setToast(t(errorKey(res.error)));
        if (res.error.code === "errors.superLikeLimit") setSuperLeft(0);
        return;
      }
      if (res?.superLikesLeft != null) setSuperLeft(res.superLikesLeft);
      setLast(res?.matched ? null : { person: decided });
      if (res?.matched) realtime?.celebrate(res);
      if (lastCard) load(); // after the answer is saved, so this person doesn't come back
    },
    [person, lastCard, realtime, superLeft, t] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const undo = async () => {
    if (!last || busy.current) return;
    const { person: back } = last;
    setLast(null);
    try {
      await api.undo(back.id);
      setPeople((p) => [back, ...(p ?? [])]);
    } catch (err) {
      setToast(t(errorKey(err)));
    }
  };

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

  // Dragging. A press that doesn't move stays a tap (photos, info button).
  const onPointerDown = (e) => {
    if (expanded || busy.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    pointer.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const onPointerMove = (e) => {
    const p = pointer.current;
    if (!p) return;
    const x = e.clientX - p.x;
    const y = e.clientY - p.y;
    if (!p.moved) {
      if (Math.hypot(x, y) < 8) return;
      p.moved = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    setDragBoth({ x, y, dragging: true });
  };
  const onPointerUp = () => {
    const p = pointer.current;
    pointer.current = null;
    if (!p?.moved) return;
    swallowClick.current = true;
    setTimeout(() => (swallowClick.current = false), 0);
    const { x, y } = dragRef.current;
    if (x > SWIPE) decide("like");
    else if (x < -SWIPE) decide("pass");
    else if (y < -SWIPE && Math.abs(x) < -y) decide("superlike");
    else setDragBoth(STILL);
  };

  const safety = (fn) => async () => {
    await fn(person.id).catch(() => {});
    next();
    if (lastCard) load();
  };

  const [dragKind, dragStrength] = dragStamp(drag);
  const cardStyle = leaving
    ? { transform: flyOut(leaving, drag), opacity: 0, transition: `transform ${LEAVE_MS}ms ease-in, opacity ${LEAVE_MS}ms ease-in` }
    : drag.dragging
      ? { transform: `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)`, transition: "none" }
      : { transform: "none", transition: "transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.2)" };

  return (
    <div className="discover-stage flex min-h-[calc(100dvh-57px-5.5rem-env(safe-area-inset-bottom))] md:min-h-[calc(100dvh-57px)] flex-col items-center overflow-hidden px-4 pb-8 pt-6">
      {me.paused && (
        <div role="status" className="mb-4 flex w-full max-w-[420px] items-center gap-3 rounded-2xl bg-white/10 p-3 text-white ring-1 ring-white/20 backdrop-blur">
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-lg">
            ⏸
          </span>
          <span className="flex-1 text-sm">{t("settings.pausedBanner")}</span>
          <button
            onClick={async () => setMe((await api.setPaused(false)).user)}
            className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-rose hover:bg-white/90"
          >
            {t("settings.resume")}
          </button>
        </div>
      )}
      {me.hasLocation && (
        <Link
          href="/picks"
          className="mb-4 flex items-center gap-2 rounded-full bg-white/10 py-2 pe-4 ps-3 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/15"
        >
          <SparklesIcon className="size-5 text-[#ff7aa2]" />
          {t("picks.title")}
          <span aria-hidden="true" className="text-white/60 rtl:-scale-x-100">›</span>
        </Link>
      )}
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

      {!me.hasLocation && (
        <section className="card-size flex flex-col justify-center gap-5 rounded-[28px] bg-surface p-7 text-ink shadow-2xl ring-1 ring-line" aria-labelledby="where-title">
          <span className="grid size-14 place-items-center rounded-2xl bg-tint text-rose">
            <PinIcon className="size-7" />
          </span>
          <div>
            <h1 id="where-title" className="text-2xl font-bold tracking-tight">
              {t("location.title")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t("location.intro")}</p>
          </div>
          <LocationPicker onSaved={setMe} />
        </section>
      )}

      {me.hasLocation && !people && <div className="card-size animate-pulse rounded-[28px] bg-white/10" />}

      {people && !person && (
        <div className="card-size flex flex-col items-center justify-center gap-4 rounded-[28px] bg-white/5 p-10 text-center text-white/80 ring-1 ring-white/10">
          <span className="radar" aria-hidden />
          <p className="max-w-xs text-lg">{t(failed ?? "swipe.empty")}</p>
          <button onClick={load} className="rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90">
            {t("verify.tryAgain")}
          </button>
        </div>
      )}

      {person && (
        <div className="card-size relative">
          {upNext && !expanded && (
            <div
              className="absolute inset-0 transition-transform duration-300"
              style={{ transform: `scale(${0.94 + 0.06 * Math.min(1, Math.hypot(drag.x, drag.y) / SWIPE)})`, opacity: 0.6 }}
              aria-hidden
            >
              <ProfileCard key={upNext.id} person={upNext} />
            </div>
          )}
          <div
            key={person.id}
            className={`card-enter absolute inset-0 touch-none select-none ${drag.dragging ? "cursor-grabbing" : "cursor-grab"}`}
            style={cardStyle}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClickCapture={(e) => {
              if (swallowClick.current) {
                e.stopPropagation();
                e.preventDefault();
              }
            }}
          >
            <ProfileCard
              person={person}
              expanded={expanded}
              onExpand={setExpanded}
              onLikeItem={setCommenting}
              stamp={leaving ?? dragKind}
              stampOpacity={leaving ? 1 : dragStrength}
              footer={
                <div className="flex justify-center gap-6 border-t border-petal px-5 py-5 text-sm text-plum/50">
                  <button onClick={() => setReporting(true)} className="hover:text-red-700">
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
      )}

      {people && (
        <div className="mt-6 flex items-center gap-5">
          <RoundButton size="sm" label={t("swipe.undo")} onClick={undo} disabled={!last} className="bg-white/95 text-amber-500">
            <UndoIcon className="size-5" />
          </RoundButton>
          <RoundButton size="md" label={t("swipe.pass")} hint="←" onClick={() => decide("pass")} disabled={!person} className="bg-white text-rose">
            <XIcon className="size-7" />
          </RoundButton>
          <RoundButton size="sm" label={t("swipe.superLike")} onClick={() => decide("superlike")} disabled={!person} className="relative bg-white/95 text-sky-500">
            <StarIcon className="size-6" />
            {superLeft != null && (
              <span className="absolute -end-1 -top-1 flex size-5 items-center justify-center rounded-full bg-sky-500 text-[11px] font-bold text-white tabular-nums ring-2 ring-[#17050f]">
                {superLeft}
              </span>
            )}
          </RoundButton>
          <RoundButton
            size="lg"
            label={t("swipe.like")}
            hint="→"
            onClick={() => decide("like")}
            disabled={!person}
            className="bg-linear-to-br from-[#ff5c8a] to-rose text-white shadow-[0_14px_36px_-8px_rgba(236,28,92,0.8)]"
          >
            <HeartIcon className="size-9" />
          </RoundButton>
        </div>
      )}

      {commenting && person && (
        <LikeComment
          person={person}
          item={commenting}
          onClose={() => setCommenting(null)}
          onSend={(extra) => {
            setCommenting(null);
            decide("like", extra);
          }}
        />
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-8 flex justify-center px-4">
        {toast && <p className="rounded-full bg-white px-5 py-2.5 text-center text-sm font-medium text-plum shadow-xl">{toast}</p>}
      </div>
      {reporting && person && (
        <ReportSheet
          person={person}
          onClose={() => setReporting(false)}
          onDone={() => {
            setReporting(false);
            next();
            if (lastCard) load();
          }}
        />
      )}
    </div>
  );
}

function RoundButton({ size, label, hint, onClick, disabled, className, children }) {
  const sizes = { sm: "size-12", md: "size-16", lg: "size-20" };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={hint ? `${label} (${hint})` : label}
      className={`action-button flex items-center justify-center rounded-full shadow-[0_10px_30px_-8px_rgba(0,0,0,0.5)] disabled:opacity-40 disabled:hover:scale-100 ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}
