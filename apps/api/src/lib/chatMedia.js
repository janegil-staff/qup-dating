// apps/api/src/lib/chatMedia.js
// Photos and GIFs in chats. Photos are uploaded straight to Cloudinary into the chat's own folder, with the
// sender's id in the name, so we can check who sent what. GIFs come from KLIPY (klipy.com) through our API,
// so the key stays on the server. Nothing here talks to a database, so it's easy to test.
import { createHmac } from "node:crypto";
import { randomId, signUploadTo } from "./photos.js";

export const CHATS_FOLDER = "qup-dating/chats";
export const chatFolder = (matchId) => `${CHATS_FOLDER}/${matchId}`;

export const signChatUpload = (cloudinary, matchId, userId, now) =>
  signUploadTo(cloudinary, `${chatFolder(matchId)}/${userId}-${randomId()}`, chatFolder(matchId), now);

/** True when this public id is a photo this user uploaded to this chat. */
export const ownsChatPhoto = (matchId, userId, publicId) =>
  typeof publicId === "string" && publicId.startsWith(`${chatFolder(matchId)}/${userId}-`) && !publicId.includes("..");

/** At most 1200 px on the longest side, compressed, in the best format for each device. */
export const chatPhotoUrl = (cloudinary, publicId, version) =>
  cloudinary.url(publicId, {
    secure: true,
    version,
    transformation: [{ width: 1200, height: 1200, crop: "limit" }, { fetch_format: "auto", quality: "auto" }],
  });

/** Only GIFs served by KLIPY are accepted, so nobody can send links to other sites as "GIFs". */
export function isKlipyUrl(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && /(^|\.)klipy\.(com|co)$/.test(hostname);
  } catch {
    return false;
  }
}

const pick = (file, sizes, formats) => {
  for (const size of sizes) for (const format of formats) if (file?.[size]?.[format]?.url) return file[size][format];
  return null;
};

/** KLIPY's response → [{ id, preview, gif }]. Ads and items without a usable file are left out. */
export function parseKlipy(json) {
  const items = json?.data?.data ?? [];
  return items
    .filter((item) => item?.type !== "ad")
    .map((item) => {
      const gif = pick(item.file, ["md", "hd", "sm"], ["gif"]);
      const preview = pick(item.file, ["sm", "xs", "md"], ["webp", "gif"]);
      if (!gif || !isKlipyUrl(gif.url)) return null;
      const size = (f) => ({ url: f.url, width: Number(f.width) || 1, height: Number(f.height) || 1 });
      return { id: String(item.slug ?? item.id), preview: size(preview ?? gif), gif: size(gif) };
    })
    .filter(Boolean);
}

/** Search (or trending, without a query) on KLIPY. */
export async function klipySearch({ apiKey, q, page = 1, perPage = 24, locale, customerId, fetchImpl = fetch }) {
  const kind = q ? "search" : "trending";
  const params = new URLSearchParams({ page: String(page), per_page: String(perPage), customer_id: String(customerId), content_filter: "medium" });
  if (q) params.set("q", q);
  if (locale) params.set("locale", locale);
  const res = await fetchImpl(`https://api.klipy.com/api/v1/${encodeURIComponent(apiKey)}/gifs/${kind}?${params}`);
  if (!res.ok) throw new Error(`KLIPY ${res.status}`);
  const json = await res.json();
  return { gifs: parseKlipy(json), hasNext: Boolean(json?.data?.has_next) };
}

/** Only the sender can delete a message, once. A video call's line in the chat isn't a message anyone wrote. */
export const canDelete = (message, userId) => Boolean(message) && !message.deletedAt && message.kind !== "call" && String(message.from) === String(userId);

/** What a message becomes when it's deleted: nothing of what was sent is kept. */
export const erased = () => ({ text: "", media: undefined, quote: undefined, reactions: [] });

/** What both people see of the reactions on a message: { emoji, mine } each. */
export const reactionsFor = (reactions = [], userId) => reactions.map((r) => ({ emoji: r.emoji, mine: String(r.user) === String(userId) }));

/**
 * The ID KLIPY gets for someone: an HMAC of their user ID with a server secret. The same person always gets the same
 * ID (so KLIPY can keep their recent GIFs), but without the secret it can't be traced back to an account.
 */
export function klipyCustomerId(userId, secret) {
  return createHmac("sha256", secret).update(`klipy:${userId}`).digest("hex").slice(0, 32);
}
