// apps/web/src/app/(app)/matches/page.jsx
// New matches: people you matched with and haven't written to yet, as photo cards. Tap one to say hi.
// Conversations are under Messages.
"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "@/lib/i18n-client";
import { useMatchList } from "@/lib/useMatchList";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/profile/VerifiedBadge";
import { EmptyState } from "@/components/matches/MatchBits";

export default function MatchesPage() {
  const { t, locale } = useI18n();
  const matches = useMatchList();

  if (!matches) return <p className="py-20 text-center text-muted">…</p>;
  if (!matches.length) return <EmptyState icon="♥" text={t("chat.empty")} href="/discover" action={t("nav.discover")} />;

  const fresh = matches.filter((m) => !m.lastMessage);
  if (!fresh.length) return <EmptyState icon="♥" text={t("chat.noNewMatches")} href="/messages" action={t("chat.toMessages")} />;

  return (
    <section>
      <h1 className="mb-4 text-2xl font-bold">{t("chat.newMatches")}</h1>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {fresh.map((m) => (
          <li key={m.id}>
            <Link href={`/matches/${m.id}`} className="group relative block aspect-[3/4] overflow-hidden rounded-3xl bg-surface-2 shadow-sm ring-1 ring-line">
              {m.person.photos?.[0] ? (
                <img src={m.person.photos[0]} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
              ) : (
                <span className="block h-full w-full">
                  <Avatar person={m.person} size="lg" />
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pb-3 pt-10 text-white">
                <span className="flex items-center gap-1 font-semibold">
                  {m.person.online && <span className="size-2.5 shrink-0 rounded-full bg-emerald-400" />}
                  <span className="truncate">
                    {m.person.name}
                    {m.person.age ? `, ${m.person.age}` : ""}
                  </span>
                  <VerifiedBadge person={m.person} className="size-4 shrink-0" />
                </span>
                <span className="block text-xs text-white/75">{timeAgo(m.createdAt, locale)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
