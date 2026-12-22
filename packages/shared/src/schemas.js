// packages/shared/src/schemas.js
// Validation shared by the API, the website and the app.
// Error messages are translation keys (errors.*), so every client shows them in its own language.
import { z } from "zod";
import { LOCALE_CODES } from "./languages.js";
import { GOAL_KEYS, HEIGHT_MAX, HEIGHT_MIN, INTEREST_KEYS, MAX_INTERESTS, MAX_LANGUAGES, MAX_PROMPTS, PROMPTS, PROMPT_MAX_LENGTH } from "./profileOptions.js";

export const MIN_AGE = 18;
export const GENDERS = ["woman", "man", "nonbinary"];

/** "Show me" for a new account, from "I am": women see men, men see women, non-binary people see everyone.
 *  Only a starting point: it can be changed in settings any time. */
export const defaultInterestedIn = (gender) => (gender === "woman" ? ["man"] : gender === "man" ? ["woman"] : [...GENDERS]);
const gender = z.enum(GENDERS, { error: "errors.chooseGender" });
export const REPORT_REASONS = ["fake", "harassment", "inappropriate", "spam", "underage", "other"];
export const REPORT_STATUSES = ["open", "dismissed", "actioned"];
/** What an admin does with a report: no rule broken, remove all their photos, or ban the account. */
export const REPORT_ACTIONS = ["dismiss", "photos", "ban"];

/** Age in whole years on `today` for a "YYYY-MM-DD" birth date. */
export function ageFrom(birthDate, today = new Date()) {
  const d = new Date(`${String(birthDate).slice(0, 10)}T00:00:00Z`);
  let age = today.getUTCFullYear() - d.getUTCFullYear();
  const m = today.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "errors.generic");
const email = z.string().trim().toLowerCase().pipe(z.email("errors.invalidEmail"));
const name = z.string().trim().min(1, "errors.required").max(50, "errors.generic");

export const birthDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "errors.required")
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "errors.required")
  .refine((v) => ageFrom(v) >= MIN_AGE, "errors.mustBe18")
  .refine((v) => ageFrom(v) <= 120, "errors.generic");

const newPassword = z.string().min(8, "errors.passwordShort").max(128, "errors.generic");

export const registerSchema = z.object({
  name,
  email,
  password: newPassword,
  birthDate: birthDateSchema,
  gender,
  locale: z.enum(LOCALE_CODES).default("en"),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "errors.required"),
});

// "Continue with Google" / "Sign in with Apple": the ID token from them, and the first name Apple gives the app once
export const SOCIAL_PROVIDERS = ["google", "apple"];
export const socialSchema = z.object({
  provider: z.enum(SOCIAL_PROVIDERS),
  idToken: z.string().min(20).max(5000),
  name: z.string().trim().max(50).optional(),
  authorizationCode: z.string().max(1000).optional(), // Apple: swapped for a token we can revoke when the account is deleted
});
// New account through Google/Apple: what they don't tell us. The birth date is what checks 18+.
export const socialCompleteSchema = z.object({
  signupToken: z.string().min(20, "errors.signupExpired").max(2000, "errors.signupExpired"),
  name: name.optional(), // never asked for after Sign in with Apple (App Review, guideline 4); the API requires it for Google
  birthDate: birthDateSchema,
  gender,
  locale: z.enum(LOCALE_CODES).default("en"),
});

// Forgot password → email with a link → /reset-password?token=…
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({
  token: z.string().min(20, "errors.resetExpired").max(200, "errors.resetExpired"),
  password: newPassword,
});

// Deleting your account asks for your password again (accounts made with Google/Apple have none)
export const deleteAccountSchema = z.object({ password: z.string().max(128).optional() });

// Account settings. currentPassword/password are left out by Google/Apple accounts that have none yet.
export const changePasswordSchema = z.object({ currentPassword: z.string().max(128).optional(), newPassword });
export const changeEmailSchema = z.object({ email, password: z.string().max(128).optional() });
export const pauseSchema = z.object({ paused: z.boolean() });
// Notifications and privacy: send only what changes
export const settingsSchema = z.object({
  showActive: z.boolean().optional(),
  allowCalls: z.boolean().optional(),
  onboarded: z.literal(true).optional(), // the guided setup was finished or skipped
  notify: z.object({ messages: z.boolean().optional(), matches: z.boolean().optional(), likes: z.boolean().optional() }).optional(),
});

const unique = (list) => new Set(list).size === list.length;

export const profileSchema = z
  .object({
    name,
    bio: z.string().trim().max(500, "errors.generic"),
    gender: z.enum(GENDERS),
    interestedIn: z.array(z.enum(GENDERS)).min(1, "errors.required"),
    ageMin: z.number().int().min(MIN_AGE).max(99),
    ageMax: z.number().int().min(MIN_AGE).max(99),
    maxDistanceKm: z.number().int().min(1).max(500),
    worldwide: z.boolean(), // no distance limit; nearest people still come first
    locale: z.enum(LOCALE_CODES),
    // Richer profile
    prompts: z
      .array(z.object({ key: z.enum(PROMPTS), answer: z.string().trim().min(1, "errors.required").max(PROMPT_MAX_LENGTH, "errors.generic") }))
      .max(MAX_PROMPTS, "errors.generic")
      .refine((list) => unique(list.map((p) => p.key)), "errors.generic"),
    interests: z.array(z.enum(INTEREST_KEYS)).max(MAX_INTERESTS, "errors.generic").refine(unique, "errors.generic"),
    heightCm: z.number().int().min(HEIGHT_MIN, "errors.generic").max(HEIGHT_MAX, "errors.generic").nullable(),
    job: z.string().trim().max(60, "errors.generic"),
    goal: z.enum(GOAL_KEYS).nullable(),
    languages: z.array(z.enum(LOCALE_CODES)).max(MAX_LANGUAGES, "errors.generic").refine(unique, "errors.generic"),
  })
  .partial()
  .refine((p) => p.ageMin == null || p.ageMax == null || p.ageMin <= p.ageMax, "errors.generic");

/** Where you are: a city from /api/cities, or the phone's / browser's position. */
export const locationSchema = z.union([
  z.object({ cityId: z.number().int().positive() }).strict(),
  z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).strict(),
]);

export const LIKE_ACTIONS = ["like", "superlike", "pass"];
export const SUPER_LIKES_PER_DAY = 3;

export const COMMENT_MAX_LENGTH = 140;

// A like can point at one prompt or photo of theirs, with an optional comment (Hinge-style)
export const likeSchema = z
  .object({
    to: objectId,
    action: z.enum(LIKE_ACTIONS),
    about: z.union([z.object({ prompt: z.enum(PROMPTS) }).strict(), z.object({ photo: z.number().int().min(0).max(5) }).strict()]).optional(),
    comment: z.string().trim().max(COMMENT_MAX_LENGTH, "errors.generic").optional(),
  })
  .refine((l) => l.action !== "pass" || (!l.about && !l.comment), "errors.generic");

// A chat message is exactly one of: text, a GIF from the picker, or a photo uploaded with chatPhotoSign
export const REACTIONS = ["❤️", "😂", "😮", "😢", "👍", "🔥"];
const gif = z.object({
  id: z.string().max(200).optional(),
  url: z.string().url().max(600),
  width: z.number().int().min(1).max(5000),
  height: z.number().int().min(1).max(5000),
});
export const messageSchema = z
  .object({
    text: z.string().trim().max(2000, "errors.generic").optional(),
    gif: gif.optional(),
    photo: z.string().min(1).max(200).optional(),
  })
  .refine((m) => [m.text, m.gif, m.photo].filter(Boolean).length === 1, "errors.required");

export const reactionSchema = z.object({ emoji: z.enum(REACTIONS).nullable() });

// Photos are uploaded straight to Cloudinary, then added by their public id
export const photoAddSchema = z.object({ publicId: z.string().min(1).max(200) });
export const photoOrderSchema = z.object({ order: z.array(z.number().int().min(0)).max(6) });

export const pushTokenSchema = z.object({ token: z.string().min(10).max(200) });

export const blockSchema = z.object({ userId: objectId });

export const reportSchema = z.object({
  userId: objectId,
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).optional(),
});

// Admin: handling a report
// Verified profiles: a selfie copying a pose the API picks, checked by an admin against the profile photos
/** Poses someone may be asked to copy, with an emoji showing it. Texts: verify.pose<Key> */
export const VERIFY_POSES = { thumbsUp: "👍", peace: "✌️", wave: "👋", pointUp: "☝️", okSign: "👌", fist: "✊" };
export const VERIFY_POSE_KEYS = Object.keys(VERIFY_POSES);
/** Why a selfie was turned down. Texts: verify.reason<Key> */
export const VERIFY_REASONS = ["pose", "face", "match"];
export const VERIFY_STATUSES = ["none", "pending", "approved", "rejected"];

export const verifySubmitSchema = z.object({ publicId: z.string().min(1).max(200) }).strict();

export const verifyDecisionSchema = z
  .object({ action: z.enum(["approve", "reject"]), reason: z.enum(VERIFY_REASONS).optional() })
  .strict()
  .refine((d) => d.action === "approve" || d.reason, { message: "errors.required", path: ["reason"] });

/** A moderator's decision on a photo held by the automatic check: show it after all, or remove it. */
export const photoDecisionSchema = z
  .object({ userId: objectId, url: z.string().url().max(500), action: z.enum(["allow", "remove"]) })
  .strict();

/** Admin → Users: ban someone, for one of the report reasons. */
export const adminBanSchema = z.object({ reason: z.enum(REPORT_REASONS) }).strict();
/** Admin → Users: make someone an admin, or a normal user again. */
export const adminRoleSchema = z.object({ role: z.enum(["admin", "user"]) }).strict();

/** Admin → Test data: add the test profiles (removing old ones first), or remove them. */
export const seedActionSchema = z.object({ action: z.enum(["seed", "clear"]) }).strict();

export const resolveReportSchema = z.object({
  action: z.enum(REPORT_ACTIONS),
  note: z.string().trim().max(1000).optional(),
});

// Confirm the email address with the 6-digit code from the email
export const verifyEmailSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "errors.codeWrong") });
