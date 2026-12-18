// apps/web/src/app/(app)/messages/page.jsx
// Your conversations, newest first, with unread counts. New matches without messages are under Matches.
"use client";

import Link from "next/link";
import { timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "@/lib/i18n-client";
import { useMatchList } from "@/lib/useMatchList";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/profile/VerifiedBadge";
import { EmptyState, OnlineDot } from "@/components/matches/MatchBits";

export default function MessagesPage() {
  const { t, locale } = useI18n();
  const matches = useMatchList();

  if (!matches) return <p className="py-20 text-center text-muted">…</p>;
  const chats = matches.filter((m) => m.lastMessage);

  if (!chats.length) return <EmptyState icon="💬" text={t("chat.noMessages")} href="/matches" action={t("chat.toMatches")} />;

  return (
    <section>
      <h1 className="mb-4 text-2xl font-bold">{t("nav.messages")}</h1>
      <ul className="divide-y divide-line overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
        {chats.map((m) => (
          <li key={m.id}>
            <Link href={`/matches/${m.id}`} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-tint">
              <span className="relative shrink-0">
                <span className="block size-14 overflow-hidden rounded-full">
                  <Avatar person={m.person} size="lg" />
                </span>
                {m.person.online && <OnlineDot className="bottom-0.5 end-0.5 size-3.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className={`flex min-w-0 items-center gap-1 ${m.unread ? "font-bold" : "font-semibold"}`}>
                    <span className="truncate">{m.person.name}</span>
                    <VerifiedBadge person={m.person} className="size-4" />
                  </span>
                  <span className={`shrink-0 text-xs ${m.unread ? "font-semibold text-brand-600" : "text-muted"}`}>{timeAgo(m.lastMessage.createdAt, locale)}</span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-3">
                  <span className={`truncate text-sm ${m.unread ? "font-medium text-ink" : "text-muted"}`}>
                    {m.lastMessage.mine && <span className="text-muted">✓ </span>}
                    {m.lastMessage.kind === "call" ? `📹 ${t("call.title")}` : m.lastMessage.kind === "photo" ? `📷 ${t("chat.photo")}` : m.lastMessage.kind === "gif" ? "GIF" : m.lastMessage.text || "❤️"}
                  </span>
                  {m.unread > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">{m.unread}</span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
