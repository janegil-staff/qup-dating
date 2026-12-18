# Qup Dating

Dating app monorepo: Express + Mongoose API, Next.js website and Expo app, sharing one package for
validation, the API client and 35 languages.

```
apps/
  api/      Express 5 + Mongoose 9 (routes/ only route, controllers/ hold the logic) → DigitalOcean
  web/      Next.js 16 + Tailwind 4 → Vercel
  mobile/   Expo SDK 58 + Expo Router → EAS
packages/
  shared/   zod schemas, languages, translations (locales/*.json), API client
```

## Getting started

```bash
npm install                      # from the repo root, installs every workspace
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env   # set your computer's LAN IP

npm run dev:api      # http://localhost:4000  (needs MongoDB, see MONGODB_URI)
npm run dev:web      # http://localhost:3000
npm run dev:mobile   # Expo dev server, scan the QR code with Expo Go
npm test             # locale + schema + API tests
```

## Test data

```bash
npm run seed         # one test profile per photo, around Oslo, plus a test account
npm run seed:clear   # delete them again, with everything they took part in
```

Every seeded person has their own photo: put portraits in `apps/api/scripts/seed-photos/women/` and `men/`
(and optionally `nonbinary/`), one per profile. See the README in that folder. The photos are uploaded to
Cloudinary (folder `qup-dating/seed`), so `CLOUDINARY_URL` must be set in `apps/api/.env`.

Sign in as `test@qup.no` / `qupdating123`. Up to eight women in Discover already like the test account, so
liking them back gives a match, and one match with a short chat is ready in Matches. Some profiles live more
than 50 km away, to show the distance filter working. Seed profiles have prompts, interests, a relationship
goal, height, job and languages; the test account starts empty, so the profile editor has something to fill in. Five open reports (two about the same person, two
with the chat that led to them) are ready on the admin page.

Seed users are marked with `seed: true` in the database. `npm run seed:clear` (and every new `npm run seed`)
deletes them together with all likes to and from them, their matches and every message in those matches,
blocks and reports, including ones made by real users, and the seed photos on Cloudinary.
Both commands refuse to run with `NODE_ENV=production`.

The same can be done on any server from the website: **Admin → Test data** adds or removes them, with a progress bar while the
photos upload. Adding only works while the database has at most 25 real accounts (`npm run seed` has the same limit), so test
profiles never end up among real users; removing always works.

## Languages

35 languages live in `packages/shared/locales/<code>.json`, one file per language, all with the same keys.
`packages/shared/src/languages.js` lists them with their native names and text direction
(Arabic, Hebrew and Persian are right-to-left).

- **Website:** the `lang` cookie, else the browser's `Accept-Language`. `<html lang dir>` follows it,
  and only the active language is sent to the browser.
- **App:** the device language through `expo-localization`, or the one picked in the app (saved on the device).
  Switching between left-to-right and right-to-left applies after the app restarts.
- **API:** errors come back as translation keys, e.g. `{ "error": "errors.mustBe18" }`, and the clients
  translate them. The user's language is saved on their profile (`locale`), ready for push notifications and emails.

To add a text: add the key to `en.json` and every other locale file. `npm test` fails if a language is
missing a key or drops a `{{placeholder}}`.

## Development build (instead of Expo Go)

Google and Apple sign-in, and other native modules, don't work in Expo Go. A development build is your own
"Expo Go" with them included: install it once, then work as before (scan the QR code from `npm run dev:mobile`, save,
reload). Rebuild only when a native package is added.

```bash
cd apps/mobile
eas device:create                                   # once per iPhone: registers it for internal builds
eas build --profile development --platform all      # gives install links/QR codes for both phones
npx expo start --dev-client                         # then open the installed app and scan
```

## Sign in with Google and Apple

"Continue with Google" on the website and in the app, and "Sign in with Apple" on iPhone (App Store guideline 4.8 asks for
Apple whenever Google is offered there). The client gets an ID token and sends it to `POST /api/auth/social`, which checks
its signature against Google's or Apple's public keys and its audience against `GOOGLE_CLIENT_IDS` / `APPLE_CLIENT_IDS`.
New people finish with their date of birth (`POST /api/auth/social/complete`), so the 18+ check stays. Accounts made this
way have no password: they delete their account without one, and "Forgot password" lets them set one. The native
buttons need a development or store build, not Expo Go. Setup: DEPLOY.md, step 4b.

## Password reset and deleting an account

**Forgot password** (website and app) emails a link in the person's own language. The link opens
`/reset-password` on the website, works once and for one hour, and signs out every other device. The API only
stores a hash of the token. The answer is the same whether the email has an account or not.

Email goes through [Resend](https://resend.com) (free plan: 3,000 emails a month, 100 a day). In `apps/api/.env`:

```bash
WEB_URL=https://your-website.example         # where the links in emails point
RESEND_API_KEY=re_...                        # resend.com → API Keys
MAIL_FROM=Qup Dating <noreply@qupda.com>     # a domain you have verified in Resend
```

Without `RESEND_API_KEY` the email is printed in the API's console instead, so you can copy the link while
developing. Until your domain is verified, Resend's `onboarding@resend.dev` sender only delivers to your own address.

**Delete account** (at the bottom of the profile, website and app) asks for the password, then deletes the
profile, uploaded photos on Cloudinary, likes, blocks, matches and every message in them. Reports stay, so
admins can still handle them; they show "Deleted account". Apple and Google require this in the app.

## Privacy policy and terms of use

`/privacy` and `/terms` on the website, linked from sign-up, the footers and the profile (app and website).
Use `https://<your website>/privacy` as the privacy policy URL in App Store Connect and Google Play.

- Company details (organisation number, contact email) are in `apps/web/src/lib/legal.js`.
- The texts are in English, with a note in the visitor's language. They describe what the code does today:
  keep them up to date when you add data, providers, analytics or paid features, and have a lawyer read them
  before launch.
- The app opens them on the website: set `EXPO_PUBLIC_WEB_URL` in `apps/mobile/.env`.
- Locations are stored rounded to about 1 km (2 decimals), as the privacy policy says.

## Admin: handling reports

Reports from the app land at `/admin` on the website, for accounts with the admin role:

```bash
npm run admin -w apps/api -- you@example.com            # sign up first, then make the account an admin
npm run admin -w apps/api -- you@example.com --remove   # take it away again
```

Admins then see an **Admin** tab. Open reports are a queue, oldest first. Each one shows the reported person
(photos, profile, other reports about them), the report and the reporter, and the chat between the two if
they matched. Every decision can have a note that only admins see:

- **Dismiss** – no rule broken; closes this report only.
- **Remove photos** – removes all their photos (uploaded ones are deleted on Cloudinary), so they disappear
  from Discover until they add new ones.
- **Ban account** – they're signed out on every device, can't sign in again ("This account has been
  suspended." in their language), disappear from Discover and lose their matches. Can be undone with Unban.

Removing photos and banning close every open report about that person. The admin page is in English only.

## Photos, GIFs and reactions in chat

- **Photos** are uploaded straight to Cloudinary into the chat's folder (`qup-dating/chats/<matchId>`), with the
  sender's id in the name, so the API can check who sent what. Deleting an account deletes the photos in its chats.
- **GIFs** come from [KLIPY](https://partner.klipy.com) (free; Tenor's API closed in June 2026 and GIPHY's costs
  money). The search goes through the API, so the key stays on the server: set `KLIPY_API_KEY` in
  `apps/api/.env`. Without it the GIF button doesn't show. Only GIFs served by KLIPY are accepted.
- **Video calls** go through [LiveKit](https://livekit.io) and work between the website, iPhone and Android in any
  combination. Only matches who have both written in the chat can call, the other person must accept, and either
  can turn calls off in Settings. The API rings the other person over the socket (or a push), checks who may call,
  and gives each of the two a token for that call's room only; the video goes through LiveKit, never our server, and
  nothing is recorded. Unanswered calls stop after 30 seconds. Each call ends up as a line in the chat. Set
  `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` in `apps/api/.env` (free LiveKit Cloud project);
  without them the call button doesn't show. The app needs a new build (camera and microphone permissions).
- **Reactions**: ❤️ 😂 😮 😢 👍 🔥, one per person per message. Double-tap (app) or double-click (website) for ❤️,
  long-press or hover for the rest. Both people see them live.

## Light and dark mode

Profile → Appearance: Dark (the default), Automatic (follows the phone or computer) or Light, saved on the
device. Change the default with `DEFAULT_THEME` in `apps/web/src/lib/theme.jsx` and `apps/mobile/src/lib/themeMode.jsx`. The
signed-in screens use theme colors instead of fixed ones:

- Website: `bg-canvas`, `bg-surface`, `bg-surface-2`, `bg-tint`, `border-line`, `text-ink`, `text-ink-soft`,
  `text-muted` (values in `apps/web/src/app/globals.css`).
- App: `const c = useColors()` and `const styles = useStyles(makeStyles)` with `makeStyles = (c) => ({ … })`
  (`apps/mobile/src/lib/themeMode.jsx`).

Discover's stage, the match screen, the landing and sign-in pages and the admin page look the same in both.

## Swiping

Drag a card right to like, left to pass, or up to super like (or use the buttons; ← → work on the website).
Everyone gets 3 super likes per 24 hours (`SUPER_LIKES_PER_DAY` in `packages/shared/src/schemas.js`); the person
gets a push and sees "… super liked you" on your card. **Undo** brings back your last swipe, unless it became a
match. **Likes You** (`/likes`) lists everyone who liked you and is waiting for an answer, super likes first, with
a live count on the tab.

**Verified profiles**: on the profile page, "Get verified" gives a random pose (👍 ✌️ 👋 ☝️ 👌 ✊). The person takes a
selfie copying it (front camera in the app; the iOS Simulator falls back to the photo library). It goes straight to
Cloudinary as an *authenticated* image, which only signed links can show, so only the admin page sees it. Admins
review the queue at `/admin/verifications`: approve, or reject with a reason. The selfie is deleted either way, and
the person gets a push and a live update. Verified people get a blue check everywhere their name is shown.
Seed data: 2 in 5 profiles are verified and 5 are waiting for review (their own photo stands in for the selfie).

**Location**: everyone sets where they are once, so people can find them by distance. Discover asks "Where are you?"
before the first card: pick a city (`GET /api/cities?q=`, 135,000 places from GeoNames via `all-the-cities`, loaded on the
first search) or tap "Use my location". The phone is only asked when that button is tapped, so nobody has to turn on
Location Services (App Store guideline 5.1.2(i)). A phone location is refreshed quietly when the app opens, if permission was
already given. "Show people worldwide" is on by default and only changes who *you* see.

**Liking a prompt or photo** (Hinge-style): in the full profile every prompt and extra photo has a heart. The like
can carry a comment (up to 140 characters). The other person sees what you liked and your comment in Likes You,
and if you match, the chat starts with it (a copy of the prompt or photo is kept, in case they change it later).

## Real-time chat and push

The API runs Socket.IO next to Express (`apps/api/src/lib/realtime.js`): new messages and matches arrive
instantly, with typing dots, "Seen" read receipts and online status. Every device of a user joins the room
`user:<id>`.

- **App:** connects with its session token. It disconnects in the background, so pushes arrive instead.
- **Website:** fetches a 10-minute real-time token through `/api/realtime/token` (the session cookie belongs to
  the website's domain) and connects to `NEXT_PUBLIC_API_URL`. Add the website's address to the API's
  `CORS_ORIGINS`, e.g. `CORS_ORIGINS=https://dating.qupda.com`.
- **Push notifications:** sent through Expo's free push service when the person isn't online, in their own
  language: "It's a match! 💕" and message previews. They need a development or store build, not Expo Go:
  run `npx eas-cli@latest init` once in `apps/mobile` (adds the project id), then
  `npx eas-cli@latest build --profile development`.

## Auth

The API signs a JWT. The website gets it as an httpOnly cookie (Next.js rewrites `/api/*` to the API, so the
cookie is first-party). The app stores it in SecureStore and sends `Authorization: Bearer …`.

## Patched packages

`patches/` holds small fixes to installed packages, applied by `patch-package` after every `npm install`:

- `expo-modules-autolinking`: the iOS build gives Expo's module scan 60 seconds instead of 5. On a slow (external) drive
  the scan took longer than 5 seconds and the build failed with "Scanning for @ExpoModule classes didn't complete".
  `EXPO_MODULE_SCAN_TIMEOUT=<ms>` overrides it. When Expo is updated, `npm install` says if the patch no longer fits:
  then check whether the new version still needs it, and delete or remake it (`npx patch-package expo-modules-autolinking`).

## Deploying

Step by step in [DEPLOY.md](DEPLOY.md): the API on DigitalOcean App Platform (`.do/app.yaml`), the website on Vercel
(Root Directory `apps/web`), the app with EAS (`apps/mobile/eas.json`). In production the API refuses to start with a
weak `JWT_SECRET` or missing `CORS_ORIGINS`/`WEB_URL`, and `PROXY_SECRET` (on both the API and the website) makes the
rate limits count per visitor instead of per Vercel server. GitHub Actions runs the tests and a website build on every push.

## Before the stores

Apple and Google expect apps where people talk to each other to have reporting, blocking and moderation.
Report and Block are in the app and API (reporting also blocks), and admins handle reports at `/admin`.
People can delete their account in the app, and the privacy policy is at `/privacy`.
Automatic photo moderation (e.g. Cloudinary's add-ons) is still to come.
