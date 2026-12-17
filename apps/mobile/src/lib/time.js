// apps/mobile/src/lib/time.js
// "2 minutes ago" and "14:05" in the user's language, from the phone's own Intl data (no translations needed)

export function timeAgo(date, locale) {
  const seconds = (new Date(date).getTime() - Date.now()) / 1000;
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

export function clock(date, locale) {
  try {
    return new Date(date).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}
