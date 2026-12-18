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
    // No Intl.RelativeTimeFormat (Hermes, the app's JavaScript engine): a clock time today, else a short date
    const d = new Date(date);
    const sameDay = new Date(now).toDateString() === d.toDateString();
    try {
      return sameDay
        ? d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
        : d.toLocaleDateString(locale, { day: "numeric", month: "short" });
    } catch {
      return sameDay ? d.toTimeString().slice(0, 5) : d.toDateString().slice(4, 10);
    }
  }
}

const DAY = 86400000;

/**
 * How recently someone was active, as a text key: presence.now (online, or within 15 minutes), presence.today,
 * presence.yesterday, presence.week (2–6 days), or null for longer ago (shown as nothing, on purpose).
 * Our own texts instead of Intl.RelativeTimeFormat, which the app's JavaScript engine (Hermes) doesn't have.
 */
export function presenceKey(person, now = Date.now()) {
  if (person?.online) return "presence.now";
  if (!person?.lastActiveAt) return null;
  const at = new Date(person.lastActiveAt).getTime();
  if (!Number.isFinite(at)) return null;
  if (now - at < 15 * 60000) return "presence.now";
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  if (at >= startOfToday.getTime()) return "presence.today";
  if (at >= startOfToday.getTime() - DAY) return "presence.yesterday";
  if (now - at < 7 * DAY) return "presence.week";
  return null;
}

/** Active now or today: worth a green dot on a card. */
export const activeRecently = (person, now) => ["presence.now", "presence.today"].includes(presenceKey(person, now));

/** A call's length as the clock shows it: 0:07, 3:25, 1:02:09. */
export function callDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(mm).padStart(2, "0")}:${ss}` : `${mm}:${ss}`;
}

/** The text key and values for a call line in the chat or the chat list. */
export function callLogText(call) {
  if (call?.status === "answered") return ["call.logAnswered", { time: callDuration(call.seconds ?? 0) }];
  if (call?.status === "declined") return ["call.logDeclined", {}];
  return ["call.logMissed", {}];
}

/** A message as it shows once its sender deleted it ("Message deleted"): nothing of what was sent is kept. */
export const erasedMessage = (m) => ({ ...m, deleted: true, text: "", media: null, quote: null, reactions: [] });

/** What a chat list shows for the last message: the text, "📷 Photo", "GIF", a call, or "Message deleted". */
export function lastMessageText(last, t) {
  if (last.kind === "deleted") return t("chat.deleted");
  if (last.kind === "call") return `📹 ${t("call.title")}`;
  if (last.kind === "photo") return `📷 ${t("chat.photo")}`;
  if (last.kind === "gif") return "GIF";
  return last.text || "❤️";
}
