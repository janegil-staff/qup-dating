// packages/shared/src/safety.js
// Gentle scam warnings in chats. Romance scams follow a pattern: quickly moving to another app, links and phone
// numbers, then money, gift cards or crypto. Early in a conversation we show a short warning under such a message
// (once per kind and chat), and a tip to the sender before they share their own number. Nothing is blocked or sent
// anywhere: it all happens on the device, from the messages it already has.

export const EARLY_MESSAGES = 50; // warnings only in the first part of a conversation
export const NEW_CHAT = 20; // the sender tip only while a chat is this new

const OFF_APP = /\b(whats\s?app|telegram|signal app|snap(chat)?|kik|wechat|viber|line id|insta(gram)?|ig:|hangouts|skype|discord)\b/i;
const MONEY_WORDS =
  /\b(crypto|bitcoin|btc|usdt|eth(ereum)?|binance|coinbase|forex|trading|invest(ment|ing)?|gift ?cards?|itunes card|steam card|western union|moneygram|paypal|cash ?app|venmo|revolut|vipps|iban|swift code|bank account|account number|kontonummer|wire transfer|loan|lån|penger|money|geld|dinero|argent|soldi|dinheiro|pieniądze|деньги|гроші|кредит)\b/i;
const AMOUNT = /(?:[$€£¥₹]\s?\d[\d\s.,]*\d?|\b\d[\d\s.,]*\s?(?:usd|eur|nok|sek|dkk|gbp|kr|kroner|dollars?|euros?)\b)/i;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|io|me|app|link|ly|xyz|info|site|online|shop|co)(?:\/\S*)?\b/i;
const PHONE = /(?:\+|\b)\d[\d\s().-]{6,}\d\b/;

const digits = (s) => (s.match(/\d/g) ?? []).length;

/** What in this text looks like an early-scam signal: "money", "offApp", "contact" (link or phone number). */
export function scamSignals(text) {
  if (typeof text !== "string" || !text.trim()) return [];
  const found = [];
  if (MONEY_WORDS.test(text) || AMOUNT.test(text)) found.push("money");
  if (OFF_APP.test(text)) found.push("offApp");
  const phone = text.match(PHONE);
  if (LINK.test(text) || (phone && digits(phone[0]) >= 8)) found.push("contact");
  return found;
}

const PRIORITY = ["money", "offApp", "contact"];

/**
 * Which received messages get a warning: messageId → kind. Only the other person's messages, only early in the
 * chat, the most serious kind per message, and each kind once per chat (the first time it comes up).
 */
export function scamWarnings(messages) {
  const shown = new Set();
  const out = new Map();
  for (const [i, m] of (messages ?? []).entries()) {
    if (i >= EARLY_MESSAGES) break;
    if (m.mine || m.kind === "call") continue;
    const kind = PRIORITY.find((k) => scamSignals(m.text).includes(k) && !shown.has(k));
    if (!kind) continue;
    shown.add(kind);
    out.set(m.id, kind);
  }
  return out;
}

/** Whether to show the sender a tip before they share a number, link or another app in a new chat. */
export function shareTip(text, messages) {
  if ((messages?.length ?? 0) >= NEW_CHAT) return false;
  const signals = scamSignals(text);
  return signals.includes("contact") || signals.includes("offApp");
}
