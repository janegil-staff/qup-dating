// apps/api/src/lib/moderation.js
// What the admin page sees, and what handling a report changes. No database here, so it's easy to test.
import { ageFrom } from "@qup-dating/shared/schemas";

const idOf = (x) => (x == null ? null : String(x._id ?? x));
const photoUrls = (user) => (user?.photos ?? []).map((p) => (typeof p === "string" ? p : p.url));

/** Small card for lists and reporters. Null if the account no longer exists. */
export function personCard(user) {
  if (!user) return null;
  return {
    id: idOf(user),
    name: user.name,
    email: user.email,
    photo: photoUrls(user)[0] ?? null,
    banned: Boolean(user.bannedAt),
  };
}

/** Everything an admin needs to judge the reported person. */
export function personDetail(user) {
  if (!user) return null;
  return {
    ...personCard(user),
    age: user.birthDate ? ageFrom(new Date(user.birthDate).toISOString().slice(0, 10)) : null,
    gender: user.gender ?? null,
    bio: user.bio ?? "",
    photos: photoUrls(user),
    locale: user.locale ?? null,
    joinedAt: user.createdAt ?? null,
    lastActiveAt: user.lastActiveAt ?? null,
    bannedAt: user.bannedAt ?? null,
    banReason: user.banReason ?? null,
  };
}

/** One report. `people` maps user id → user document (missing = deleted account). */
export function reportView(report, people, extra = {}) {
  const user = (id) => people.get(idOf(id)) ?? null;
  const handler = user(report.handledBy);
  return {
    id: idOf(report),
    reason: report.reason,
    details: report.details ?? "",
    status: report.status,
    action: report.action ?? null,
    note: report.note ?? null,
    createdAt: report.createdAt,
    handledAt: report.handledAt ?? null,
    handledBy: handler ? { id: idOf(handler), name: handler.name } : null,
    from: personCard(user(report.from)) ?? { id: idOf(report.from), deleted: true },
    about: personCard(user(report.about)) ?? { id: idOf(report.about), deleted: true },
    ...extra,
  };
}

/** The chat between reporter and reported, oldest first, labelled by who wrote each message. */
export function conversationView(match, messages, reporterId) {
  if (!match) return null;
  return {
    matchedAt: match.createdAt ?? null,
    endedAt: match.endedAt ?? null,
    messages: [...messages]
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((m) => ({ id: idOf(m), by: idOf(m.from) === idOf(reporterId) ? "reporter" : "reported", text: m.text, ...(m.deletedAt && { deleted: true }), createdAt: m.createdAt })),
  };
}

/** The fields an admin's decision sets on the report(s). */
export function resolution(action, adminId, note, now = new Date()) {
  return {
    status: action === "dismiss" ? "dismissed" : "actioned",
    action,
    note: note?.trim() || null,
    handledBy: adminId,
    handledAt: now,
  };
}

/**
 * Which reports a decision closes. Dismissing closes only this one; removing photos or banning deals with the
 * person, so every open report about them is closed with it.
 */
export const resolvedScope = (action, report) =>
  action === "dismiss" ? { _id: report._id, status: "open" } : { about: report.about, status: "open" };
