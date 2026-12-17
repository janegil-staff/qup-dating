// packages/shared/src/realtime.js
// One real-time connection for the website and the app.
//   app:     connectRealtime({ url: API_URL, getToken: () => sessionToken })
//   website: connectRealtime({ url: NEXT_PUBLIC_API_URL, getToken: () => api.realtimeToken() })
// getToken runs on every (re)connect, so short-lived tokens are always fresh.
import { io } from "socket.io-client";

export function connectRealtime({ url, getToken }) {
  return io(url, {
    auth: (cb) => {
      Promise.resolve(getToken())
        .then((token) => cb({ token }))
        .catch(() => cb({}));
    },
    transports: ["websocket", "polling"],
    reconnectionDelayMax: 10000,
  });
}

/** "Today", "Yesterday" or a date, in the user's language; for grouping chat messages by day. */
export function dayLabel(date, locale, now = new Date()) {
  const d = new Date(date);
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(now)) / 86400000);
  try {
    if (days >= -1) {
      const text = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(days, "day");
      return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
    }
    return d.toLocaleDateString(locale, { weekday: days > -7 ? "long" : undefined, day: "numeric", month: "long" });
  } catch {
    return d.toDateString();
  }
}

/** "5 minutes ago" in the user's language (no translation files needed). */
export function timeAgo(date, locale, now = Date.now()) {
  const seconds = (new Date(date).getTime() - now) / 1000;
  const steps = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    for (const [unit, s] of steps) if (Math.abs(seconds) >= s) return rtf.format(Math.round(seconds / s), unit);
    return rtf.format(0, "minute");
  } catch {
    return new Date(date).toLocaleDateString();
  }
}
