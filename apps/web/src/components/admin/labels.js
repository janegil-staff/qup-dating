// apps/web/src/components/admin/labels.js
// The admin page is for the team, so it is in English only.
import { timeAgo } from "@qup-dating/shared/realtime";

export const REASONS = {
  harassment: { label: "Harassment", tone: "bg-red-50 text-red-800 ring-red-200" },
  underage: { label: "Under 18", tone: "bg-red-50 text-red-800 ring-red-200" },
  inappropriate: { label: "Sexual content", tone: "bg-red-50 text-red-800 ring-red-200" },
  spam: { label: "Spam", tone: "bg-amber-50 text-amber-800 ring-amber-200" },
  fake: { label: "Fake profile", tone: "bg-violet-50 text-violet-800 ring-violet-200" },
  other: { label: "Other", tone: "bg-slate-100 text-slate-700 ring-slate-200" },
};

export const OUTCOMES = {
  dismiss: "Dismissed",
  photos: "Photos removed",
  ban: "Account banned",
};

export const TABS = [
  { status: "open", label: "Open" },
  { status: "actioned", label: "Actioned" },
  { status: "dismissed", label: "Dismissed" },
];

export const GENDERS = { woman: "Woman", man: "Man", nonbinary: "Non-binary" };

export const ago = (date) => (date ? timeAgo(date, "en") : "");

export function when(date) {
  if (!date) return "";
  return new Date(date).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function day(date) {
  if (!date) return "";
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Verifications
export const POSES = { thumbsUp: "Thumbs up", peace: "Peace sign", wave: "Wave at the camera", pointUp: "Point up", okSign: "OK sign", fist: "Fist next to the cheek" };
export const VERIFY_REJECTIONS = [
  { reason: "pose", label: "Wrong pose" },
  { reason: "face", label: "Face not clear" },
  { reason: "match", label: "Not the same person" },
];
