// packages/shared/src/profileOptions.js
// Choices for richer profiles. Keys are stored in the database; texts come from the locale files
// (prompt.<key>, interest.<key>, goal.<key>). Emoji are the same in every language.

export const MAX_PROMPTS = 3;
export const MAX_INTERESTS = 8;
export const MAX_LANGUAGES = 5;
export const PROMPT_MAX_LENGTH = 150;
export const HEIGHT_MIN = 120;
export const HEIGHT_MAX = 230;

export const PROMPTS = ["perfectSunday", "firstDate", "greenFlag", "geekOut", "bestTrip", "simplePleasures", "unpopularOpinion", "twoTruths"];

export const INTERESTS = {
  hiking: "🥾",
  skiing: "⛷️",
  running: "🏃",
  gym: "🏋️",
  yoga: "🧘",
  football: "⚽",
  climbing: "🧗",
  swimming: "🏊",
  cooking: "🍳",
  coffee: "☕",
  wine: "🍷",
  foodie: "🍜",
  travel: "✈️",
  music: "🎵",
  concerts: "🎤",
  festivals: "🎪",
  movies: "🎬",
  gaming: "🎮",
  reading: "📚",
  art: "🎨",
  photography: "📷",
  dogs: "🐶",
  cats: "🐱",
  dancing: "💃",
};
export const INTEREST_KEYS = Object.keys(INTERESTS);

export const GOALS = {
  longTerm: "💘",
  longTermOpen: "😍",
  shortTermOpen: "🥂",
  newFriends: "👋",
  notSure: "🤔",
};
export const GOAL_KEYS = Object.keys(GOALS);

/**
 * How complete a profile is, 0–100, and the first thing still missing (a translation key), so the editor can
 * nudge people towards profiles that get more matches.
 */
export function profileCompleteness(p = {}) {
  const photos = p.photos?.length ?? 0;
  const prompts = p.prompts?.filter((x) => x.answer?.trim()).length ?? 0;
  const steps = [
    [photos >= 1, 20, "photos.title"],
    [photos >= 3, 10, "photos.title"],
    [Boolean(p.bio?.trim()), 10, "profile.bio"],
    [prompts >= 1, 10, "profile.prompts"],
    [prompts >= MAX_PROMPTS, 10, "profile.prompts"],
    [(p.interests?.length ?? 0) >= 3, 10, "profile.interests"],
    [Boolean(p.goal), 10, "profile.goal"],
    [Boolean(p.gender) && (p.interestedIn?.length ?? 0) > 0, 5, "profile.gender"],
    [Boolean(p.heightCm), 5, "profile.height"],
    [Boolean(p.job?.trim()), 5, "profile.job"],
    [(p.languages?.length ?? 0) > 0, 5, "profile.languages"],
  ];
  const percent = steps.reduce((sum, [done, weight]) => sum + (done ? weight : 0), 0);
  return { percent, next: steps.find(([done]) => !done)?.[2] ?? null };
}

/** "Bergen, Norway" (the country in the reader's language when the platform knows it, else its code). */
export function placeLabel(place, locale = "en") {
  if (!place?.name) return "";
  let country = place.country ?? "";
  try {
    if (country && typeof Intl !== "undefined" && Intl.DisplayNames) country = new Intl.DisplayNames([locale, "en"], { type: "region", fallback: "code" }).of(country) ?? country;
  } catch {
    // an unknown code or a platform without DisplayNames: keep the code
  }
  return country ? `${place.name}, ${country}` : place.name;
}

/** A daily pick's reason (from the API) as { icon, text } for a chip, in the reader's language. */
export function pickReason(t, reason) {
  switch (reason?.key) {
    case "picks.inCommon": {
      const interest = t(`interest.${reason.interest}`);
      return {
        icon: INTERESTS[reason.interest] ?? "✨",
        text: reason.more > 0 ? t("picks.inCommonMore", { interest, more: reason.more }) : t("picks.inCommon", { interest }),
      };
    }
    case "picks.sameGoal":
      return { icon: GOALS[reason.goal] ?? "💘", text: t("picks.sameGoal") };
    case "verify.badge":
      return { icon: "✓", text: t("verify.badge") };
    case "picks.nearby":
      return { icon: "📍", text: t("picks.nearby") };
    default:
      return null;
  }
}
