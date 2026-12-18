// apps/web/src/app/(app)/matches/page.jsx
"use client";

import { VerifiedBadge } from "@/components/profile/VerifiedBadge";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "@/lib/i18n-client";
import { useRealtime } from "@/lib/realtime";
import { api } from "@/lib/api";
import { Avatar } from "@/components/Avatar";

function OnlineDot({ className = "" }) {
  return <span className={`absolute block rounded-full bg-emerald-500 ring-2 ring-white ${className}`} />;
}

export default function MatchesPage() {
  const { t, locale } = useI18n();
  const [matches, setMatches] = useState(null);

  const load = useCallback(() => api.matches().then((r) => setMatches(r.matches)).catch(() => setMatches([])), []);
  useEffect(() => {
    load();
  }, [load]);

  // Live: new messages move the chat to the top, new matches appear, online dots follow presence
  useRealtime("message:new", ({ matchId, message }) =>
    setMatches((list) => {
      if (!list) return list;
      const m = list.find((x) => x.id === matchId);
      if (!m) return load(), list;
      const counts = !message.mine && !(message.kind === "call" && message.call?.status !== "missed"); // an answered call isn't unread
      const updated = { ...m, lastMessage: message, lastMessageAt: message.createdAt, unread: counts ? m.unread + 1 : m.unread };
      return [updated, ...list.filter((x) => x.id !== matchId)];
    })
  );
  useRealtime("match:new", () => load());
  useRealtime("match:ended", () => load()); // someone deleted their account
  useRealtime("presence", ({ userId, online, lastActiveAt }) =>
    setMatches((list) => list?.map((m) => (m.person.id === userId ? { ...m, person: { ...m.person, online, lastActiveAt } } : m)))
  );

  if (!matches) return <p className="py-20 text-center text-muted">…</p>;

  const fresh = matches.filter((m) => !m.lastMessage);
  const chats = matches.filter((m) => m.lastMessage);

  if (!matches.length)
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl bg-surface p-10 text-center shadow">
        <span className="flex size-16 items-center justify-center rounded-full bg-tint text-3xl text-brand-600">♥</span>
        <p className="text-muted">{t("chat.empty")}</p>
      </div>
    );

  return (
    <div className="space-y-8">
      {fresh.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-muted">{t("chat.newMatches")}</h2>
          <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2">
            {fresh.map((m) => (
              <li key={m.id} className="shrink-0">
                <Link href={`/matches/${m.id}`} className="group flex w-20 flex-col items-center gap-2">
                  <span className="relative rounded-full bg-gradient-to-br from-[#ff4f86] to-[#ec1c5c] p-[3px] transition group-hover:scale-105">
                    <span className="block rounded-full bg-surface p-[2px]">
                      <span className="block size-16 overflow-hidden rounded-full">
                        <Avatar person={m.person} size="lg" />
                      </span>
                    </span>
                    {m.person.online && <OnlineDot className="bottom-1 end-1 size-3.5" />}
                  </span>
                  <span className="w-full truncate text-center text-sm font-medium">{m.person.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {chats.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-muted">{t("chat.messages")}</h2>
          <ul className="divide-y divide-brand-100 overflow-hidden rounded-3xl bg-surface shadow-sm">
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
                      <span className={`shrink-0 text-xs ${m.unread ? "font-semibold text-brand-600" : "text-muted"}`}>
                        {timeAgo(m.lastMessage.createdAt, locale)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-3">
                      <span className={`truncate text-sm ${m.unread ? "font-medium text-ink" : "text-muted"}`}>
                        {m.lastMessage.mine && <span className="text-muted">✓ </span>}
                        {m.lastMessage.kind === "call" ? `📹 ${t("call.title")}` : m.lastMessage.kind === "photo" ? `📷 ${t("chat.photo")}` : m.lastMessage.kind === "gif" ? "GIF" : m.lastMessage.text || "❤️"}
                      </span>
                      {m.unread > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">
                          {m.unread}
                        </span>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
