// apps/web/src/lib/useMatchList.js
// Your matches and conversations, kept live: new messages move a chat to the top, new matches appear, online dots
// follow presence. Used by Matches (new matches) and Messages (conversations).
"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useRealtime } from "@/lib/realtime";

export function useMatchList() {
  const [matches, setMatches] = useState(null);

  const load = useCallback(() => api.matches().then((r) => setMatches(r.matches)).catch(() => setMatches([])), []);
  useEffect(() => {
    load();
  }, [load]);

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
  useRealtime("message:deleted", () => load()); // the preview and unread count may change
  useRealtime("match:ended", () => load()); // unmatched, or someone deleted their account
  useRealtime("presence", ({ userId, online, lastActiveAt }) =>
    setMatches((list) => list?.map((m) => (m.person.id === userId ? { ...m, person: { ...m.person, online, lastActiveAt } } : m)))
  );

  return matches;
}
