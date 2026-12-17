// apps/web/src/components/MatchCelebration.jsx
"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useT } from "@/lib/i18n-client";
import { Avatar } from "@/components/Avatar";

const HEARTS = Array.from({ length: 14 }, (_, i) => i);

// Full-screen "It's a match!": both photos, a heart that pops between them, hearts floating up.
export function MatchCelebration({ match, me, onClose }) {
  const t = useT();
  const mine = match.me ?? me;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={t("swipe.itsAMatch")} className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#2d0a24]/85 p-6 backdrop-blur-sm">
      {HEARTS.map((i) => (
        <span
          key={i}
          aria-hidden="true"
          className="match-heart absolute bottom-[-2rem] text-rose-400/80"
          style={{ left: `${(i * 37) % 100}%`, fontSize: `${14 + ((i * 7) % 22)}px`, animationDelay: `${(i % 7) * 0.35}s` }}
        >
          ♥
        </span>
      ))}

      <div className="match-card relative w-full max-w-sm text-center text-white">
        <p className="font-script text-6xl text-white drop-shadow">{t("swipe.itsAMatch")}</p>
        <p className="mt-3 text-white/80">{t("swipe.matchWith", { name: match.person.name })}</p>

        <div className="relative mx-auto mt-10 flex h-48 w-72 items-center justify-center">
          <div className="absolute start-2 size-40 -rotate-8 overflow-hidden rounded-[2rem] shadow-2xl ring-4 ring-white">
            <Avatar person={mine} size="lg" />
          </div>
          <div className="absolute end-2 size-40 rotate-8 overflow-hidden rounded-[2rem] shadow-2xl ring-4 ring-white">
            <Avatar person={match.person} size="lg" />
          </div>
          <span className="match-pop relative z-10 flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-[#ff4f86] to-[#ec1c5c] text-3xl shadow-xl ring-4 ring-white">
            ♥
          </span>
        </div>

        <div className="mt-12 space-y-3">
          <Link
            href={`/matches/${match.matchId}`}
            onClick={onClose}
            className="block rounded-full bg-gradient-to-r from-[#ff4f86] to-[#ec1c5c] py-4 text-lg font-semibold shadow-[0_12px_30px_-10px_rgba(236,28,92,0.8)]"
          >
            {t("swipe.sendMessage")}
          </Link>
          <button onClick={onClose} className="block w-full rounded-full py-3 font-semibold text-white/80 hover:text-white">
            {t("swipe.keepSwiping")}
          </button>
        </div>
      </div>
    </div>
  );
}
