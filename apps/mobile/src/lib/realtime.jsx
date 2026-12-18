// apps/mobile/src/lib/realtime.jsx
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { connectRealtime } from "@qup-dating/shared/realtime";
import { API_URL } from "./config";
import { useAuth } from "./auth";
import { registerForPush } from "./push";
import { MatchCelebration } from "../components/MatchCelebration";

const RealtimeContext = createContext(null);

// One socket while signed in, push registration, taps on notifications, and the match celebration.
export function RealtimeProvider({ children }) {
  const { api, me, getToken } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [celebration, setCelebration] = useState(null);
  const [likes, setLikes] = useState(0); // badge on the Likes tab
  const [unread, setUnread] = useState(0); // badge on the Matches tab and the app icon

  const refreshLikes = useCallback(() => {
    api
      .likesReceived()
      .then((r) => setLikes(r.people.length))
      .catch(() => {});
  }, [api]);

  const refreshUnread = useCallback(() => {
    api
      .unread()
      .then((r) => {
        setUnread(r.messages);
        if (Platform.OS !== "web") Notifications.setBadgeCountAsync(r.messages).catch(() => {});
      })
      .catch(() => {});
  }, [api]);

  useEffect(() => {
    if (!me?.id) return;
    const socket = connectRealtime({ url: API_URL, getToken });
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
    refreshLikes();
    refreshUnread();

    // Offline in the background (so pushes arrive), back online when the app returns
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && !socket.connected) {
        socket.connect();
        refreshLikes();
        refreshUnread();
      }
      if (state === "background") socket.disconnect();
    });

    registerForPush(api);
    return () => {
      sub.remove();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tapping a notification opens that chat
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const url = response.notification.request.content.data?.url;
      if (typeof url === "string" && url.startsWith("/")) router.push(url);
    });
    return () => sub.remove();
  }, []);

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

/** Listen to a real-time event while the screen is mounted (re-subscribes on reconnect). */
export function useRealtime(event, handler) {
  const ctx = useContext(RealtimeContext);
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => ctx?.on(event, (data) => ref.current(data)), [ctx, ctx?.connected, event]);
}
