// apps/web/src/lib/realtime.jsx
"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { connectRealtime } from "@qup-dating/shared/realtime";
import { api } from "@/lib/api";
import { MatchCelebration } from "@/components/MatchCelebration";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const RealtimeContext = createContext(null);

// One socket for the signed-in area. Also shows the "It's a match!" celebration, wherever you are.
export function RealtimeProvider({ me, children }) {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [celebration, setCelebration] = useState(null);
  const [likes, setLikes] = useState(0); // for the badge on the Likes tab
  const [unread, setUnread] = useState(0); // messages you haven't read, for the badge on Matches

  const refreshLikes = useCallback(() => {
    api
      .likesReceived()
      .then((r) => setLikes(r.people.length))
      .catch(() => {});
  }, []);

  const refreshUnread = useCallback(() => {
    api
      .unread()
      .then((r) => setUnread(r.messages))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!me) return;
    const socket = connectRealtime({ url: API_URL, getToken: () => api.realtimeToken() });
    socketRef.current = socket;
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("match:new", (m) => {
      setCelebration(m);
      refreshLikes();
    });
    socket.on("like:new", refreshLikes);
    socket.on("message:new", ({ message }) => !message?.mine && refreshUnread());
    socket.on("unread:changed", refreshUnread);
    socket.on("match:ended", refreshUnread);
    socket.on("connect", refreshUnread); // also catches up after the laptop wakes
    refreshLikes();
    refreshUnread();
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const emit = useCallback((event, payload) => socketRef.current?.emit(event, payload), []);
  const on = useCallback((event, handler) => {
    const socket = socketRef.current;
    socket?.on(event, handler);
    return () => socket?.off(event, handler);
  }, []);

  return (
    <RealtimeContext.Provider value={{ connected, emit, on, celebrate: setCelebration, likes, refreshLikes, unread, refreshUnread }}>
      {children}
      {celebration && <MatchCelebration match={celebration} me={me} onClose={() => setCelebration(null)} />}
    </RealtimeContext.Provider>
  );
}

export const useRealtimeContext = () => useContext(RealtimeContext);

/** Listen to a real-time event while the component is mounted (re-subscribes on reconnect). */
export function useRealtime(event, handler) {
  const ctx = useContext(RealtimeContext);
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => ctx?.on(event, (data) => ref.current(data)), [ctx, ctx?.connected, event]);
}
