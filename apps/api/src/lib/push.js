// apps/api/src/lib/push.js
// Push notifications through Expo's free push service (no account or key needed by default).
export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const BATCH = 100; // Expo accepts up to 100 messages per request

export const isExpoToken = (t) => typeof t === "string" && /^Expo(nent)?PushToken\[.+\]$/.test(t);

/**
 * Sends one notification to each token. Returns the tokens Expo says are no longer registered,
 * so the caller can remove them. badge (optional) is the number on the app icon (iOS).
 */
export async function sendPush(tokens, { title, body, data, badge }, fetchImpl = fetch) {
  const valid = [...new Set(tokens.filter(isExpoToken))];
  const dead = [];
  for (let i = 0; i < valid.length; i += BATCH) {
    const batch = valid.slice(i, i + BATCH);
    const messages = batch.map((to) => ({ to, title, body, data, sound: "default", channelId: "default", ...(Number.isInteger(badge) && { badge }) }));
    try {
      const res = await fetchImpl(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(messages),
      });
      const tickets = (await res.json())?.data ?? [];
      tickets.forEach((ticket, k) => {
        if (ticket?.details?.error === "DeviceNotRegistered") dead.push(batch[k]);
      });
    } catch (err) {
      console.warn("Push failed:", err.message); // a missed push must never break a request
    }
  }
  return dead;
}

/** Shortens a chat message for a notification preview. */
export const preview = (text, max = 120) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
