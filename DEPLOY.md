# DEPLOY.md

How Qup Dating goes live:

| Part    | Where                                | Address                        |
| ------- | ------------------------------------ | ------------------------------ |
| API     | DigitalOcean App Platform, Amsterdam | `https://qup-dating-o7fmd.ondigitalocean.app` |
| Website | Vercel                               | `https://dating.qupda.com`     |
| App     | EAS Build → TestFlight / Google Play | `com.qup.dating`               |
| Data    | MongoDB Atlas (EU), Cloudinary       |                                |

Do the steps in this order: each one needs the addresses from the one before.

## 0. Secrets

Make two long random values and keep them in your password manager:

```bash
openssl rand -hex 32   # JWT_SECRET (API only)
openssl rand -hex 32   # PROXY_SECRET (the same value on the API and the website)
```

Use **new** Cloudinary keys and a **new** MongoDB password for production, not the ones from your development `.env`.
Any secret that has been in a screenshot, a chat or a commit counts as used: replace it, in development too.

## 1. Database: MongoDB Atlas

1. Create a cluster in an EU region (Stockholm `eu-north-1` or Frankfurt `eu-central-1`), so personal data stays in the EEA.
2. Database Access → add a user with a long generated password, role _Read and write to any database_.
3. Network Access: App Platform has no fixed outgoing IP address, so either
   - allow `0.0.0.0/0` (then the long password is what protects the database), or
   - pay for a dedicated egress IP on the DigitalOcean app and allow only that.
4. Connect → Drivers → copy the URI and add the database name: `mongodb+srv://…mongodb.net/qup-dating?retryWrites=true&w=majority`. That's `MONGODB_URI`.

## 2. API: DigitalOcean App Platform

1. Push the repo to GitHub. If it isn't `janegil-staff/qup-dating`, change `repo:` in `.do/app.yaml`.
2. Create the app: `doctl apps create --spec .do/app.yaml`, or in the control panel: Apps → Create App → GitHub → this repo, then _Edit spec_ and paste `.do/app.yaml`.
3. Settings → api → Environment variables, fill in the secrets: `MONGODB_URI`, `JWT_SECRET`, `PROXY_SECRET`, `CLOUDINARY_URL`, `RESEND_API_KEY`, `KLIPY_API_KEY`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `APPLE_PRIVATE_KEY` (and `LIVEKIT_URL`).
4. DNS for qupda.com: a `CNAME` record `api.dating` → the app's `…ondigitalocean.app` address. App Platform then issues the certificate.
5. Check: `https://qup-dating-o7fmd.ondigitalocean.app/api/health` answers `{"ok":true}`. If the app won't start, the log lists the settings that are missing or unsafe.

Keep `instance_count: 1`. Real-time chat, the rate limits and ringing video calls live in the server's memory, so a second instance would
split them. When it needs more power, pick a bigger `instance_size_slug` instead.

If the log says `WARNING: … seed (test) profiles are in the production database`, remove them at once (step 5).

_On a Droplet instead:_ Node 22 + PM2 + nginx with Certbot. Use `npm ci --workspace=@qup-dating/api --omit=dev` and `npm start -w @qup-dating/api`. Have nginx forward websockets (`Upgrade`/`Connection` headers) and set the visitor's address in a header (`proxy_set_header X-Real-IP $remote_addr;`). Then use `CLIENT_IP_HEADER=x-real-ip`.

## 3. Email: Resend

1. resend.com → Domains → add `qupda.com` and put the DNS records it shows (SPF, DKIM) in your DNS.
2. Once verified, create an API key → `RESEND_API_KEY`. `MAIL_FROM` is already `Qup Dating <noreply@qupda.com>`.

## 4. Website: Vercel

1. Add New → Project → this GitHub repo. **Root Directory: `apps/web`**. Vercel finds Next.js and the npm workspace.
2. Environment variables (Production):
   - `API_URL` = `https://qup-dating-o7fmd.ondigitalocean.app`
   - `NEXT_PUBLIC_API_URL` = `https://qup-dating-o7fmd.ondigitalocean.app`
   - `PROXY_SECRET` = the same value as on the API
3. Domains → add `dating.qupda.com`, and in DNS a `CNAME` record `dating` → `cname.vercel-dns.com`.
4. Check: open `https://dating.qupda.com`, sign up, upload a photo, open a chat in two browsers and see messages arrive live.

## 4b. Sign in with Google and Apple

**Google** (Google Cloud Console → APIs & Services):

1. OAuth consent screen: External, app name Qup Dating, support email, links to `/privacy` and `/terms`.
2. Credentials → Create OAuth client ID, three times:
   - **Web application**: authorised JavaScript origins `https://dating.qupda.com` (and `http://localhost:3000` for testing).
   - **iOS**: bundle ID `com.qup.dating`.
   - **Android**: package `com.qup.dating` and the SHA-1 of the signing key (EAS → Credentials, and the Google Play app signing key once it's on Play).
3. Settings:
   - API `GOOGLE_CLIENT_IDS` = all three client IDs, comma-separated
   - Website `NEXT_PUBLIC_GOOGLE_CLIENT_ID` = the Web client ID
   - App (in `eas.json` → `env`, or `.env` locally) `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` = the Web client ID and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` = the iOS client ID. Rebuild the app after changing them.

**Apple**: in the Apple Developer account, Identifiers → `com.qup.dating` → turn on _Sign in with Apple_. EAS does this for you on the next build (`usesAppleSignIn` is in `app.json`). `APPLE_CLIENT_IDS` on the API is already `com.qup.dating`.

**Apple key, for deleting accounts** (the App Store requires that deleting an account also revokes Sign in with Apple):
1. developer.apple.com → Certificates, IDs & Profiles → **Keys** → **+** → name it `Qup Dating Sign in with Apple`, tick **Sign in with Apple**, Configure → primary App ID `com.qup.dating` → Save → Continue → Register.
2. **Download** the `.p8` file (only possible once; keep it somewhere safe, never in git) and note the **Key ID**.
3. API settings: `APPLE_KEY_ID` = the Key ID, `APPLE_TEAM_ID` = `Z4P9762QN5`, `APPLE_PRIVATE_KEY` = the text of the `.p8` file. In a `.env` file, put it on one line in quotes with `\n` for the line breaks:
   `awk 'NF {printf "%s\\n", $0}' AuthKey_XXXXXXXXXX.p8` prints it that way.

Without the key, Apple sign-in still works, but tokens aren't revoked when someone deletes their account, and the API warns at start.

New people who come through Google or Apple are asked for their date of birth before the account is made (18+). An existing account with the same email is linked, but only when Google or Apple has confirmed that email.

## 4c. Video calls: LiveKit

1. cloud.livekit.io → create a project (a free one is enough to start) → Settings → Keys → **Create key**.
2. Copy the three lines it shows (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`) into the API's environment variables on
   DigitalOcean straight away: the secret is shown only once. They go on the API only, never on Vercel or in `eas.json`.
3. Without them the call button doesn't show; everything else works.
4. Check: two people who have both written in a chat can call each other from the website and the app, the other side rings, and the
   call ends up as a line in the chat ("Video call · 0:42").

The app needs a build made after video calls were added (it contains LiveKit's native code). Expo Go and older builds hide the button.

## 4d. Error reports: Sentry

1. sentry.io → create an organization in the **EU** data region → three projects: Node.js (API), Next.js (website), React Native (app).
2. Copy each project's DSN:
   - API (DigitalOcean): `SENTRY_DSN`
   - Website (Vercel): `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_DSN` (the Next.js project's DSN in both)
   - App: `EXPO_PUBLIC_SENTRY_DSN` in `apps/mobile/eas.json` (preview and production). A DSN isn't secret.
3. Without a DSN nothing is sent. Reports never contain messages, photos, what people typed, emails or IP addresses
   (`packages/shared/src/errorReports.js` removes them), only what failed, where, the device or browser and the account ID.
4. Check: Sentry → Issues stays empty in normal use. Turn on email alerts for new issues.

Source maps (readable stack traces) for the app need a Sentry auth token in EAS; it works without, just less readable.

## 4e. Photo checks: Sightengine

1. sightengine.com → sign up → API keys → `SIGHTENGINE_API_USER` and `SIGHTENGINE_API_SECRET` on the API.
   The free plan is for testing only; for the live app take a paid plan (each photo is 2 operations: nudity and gore).
2. Every new profile photo is checked before others can see it:
   - nudity or gore: **not shown**, the person is asked to choose another, a moderator confirms
   - borderline (very suggestive), or the check failed: **being checked**, hidden until a moderator decides
   - everything else: shown at once
3. Held photos are in the admin area under **Photos**: Allow (shown from then on) or Remove (deleted, the person is told).
4. Photos sent in chats are checked too, but never blocked: one that may contain nudity is shown **blurred** to the other
   person, with "Tap to view" and "Report" on it. The sender sees that it was shown blurred.
5. Without the keys, photos aren't checked (like before), and the API's start log says so in production.

## 5. First admin

From your computer, against the production database:

```bash
MONGODB_URI="<production URI>" npm run admin -w apps/api -- you@qupda.com
```

Sign up on the website with that email first.

**Seed data only before launch.** Seed profiles are invented people, and the test account's password is in the code. To try the
live site before launch, add them in **Admin → Test data** on the website. That only works while the database has at most 25 real
accounts (`npm run seed` has the same limit, and refuses with `NODE_ENV=production`). **Remove them before launch**, with
**Remove test profiles** on the same page, or:

```bash
MONGODB_URI="<production URI>" npm run seed:clear -w apps/api
```

As long as seed profiles are in the production database, the API logs a warning when it starts.

## 6. App: EAS

```bash
npm i -g eas-cli
cd apps/mobile
eas login
eas init            # links the project and adds its projectId to app.json
eas build --profile preview --platform ios       # or android: installable test build
eas build --profile production --platform all
eas submit --platform ios                        # TestFlight / App Store Connect
eas submit --platform android                    # Google Play (internal testing first)
```

`eas.json` builds against the production API and website. Version numbers count up by themselves (`autoIncrement`).

For App Review and Google Play:

- Age rating 18+ (Apple: 17+, the highest), and say in the review notes that it's a dating app with video calls between matches.
- Privacy policy URL: `https://dating.qupda.com/privacy`. Terms: `https://dating.qupda.com/terms`.
- Account deletion is under Settings → Delete account (and at `https://dating.qupda.com/delete-account`). Report (with a reason, and it
  also blocks) is on every profile in Discover, in every chat's menu, on blurred photos in chats and in video calls; block is in the same
  places (guideline 1.2 for user content). Photos that may contain nudity are blurred in chats until tapped.
- App Store privacy labels: name, email, birth date, photos, coarse location, messages, and audio/video for calls (not stored), all linked
  to the account and used only for the app's own features. Camera and microphone are asked for when a call starts.
- Give the reviewers a test account in the production database, with a photo and a match to chat with.
- Google Play's Data safety form should match the privacy policy: name, email, birth date, photos, approximate location, messages,
  audio and video in calls (passed through, not stored); nothing sold, nothing used for ads.
- Build `production` for the stores after `apply-video-calls.sh`, and test a call on a real phone before submitting.

## Settings at a glance

| Variable              | API | Web | App | Value                                                        |
| --------------------- | --- | --- | --- | ------------------------------------------------------------ |
| `NODE_ENV`            | ✓   |     |     | `production`                                                 |
| `MONGODB_URI`         | ✓   |     |     | Atlas URI                                                    |
| `JWT_SECRET`          | ✓   |     |     | 64 random hex characters                                     |
| `PROXY_SECRET`        | ✓   | ✓   |     | the same random value in both                                |
| `CLIENT_IP_HEADER`    | ✓   |     |     | `do-connecting-ip` (App Platform)                            |
| `CORS_ORIGINS`        | ✓   |     |     | `https://dating.qupda.com`                                   |
| `WEB_URL`             | ✓   |     |     | `https://dating.qupda.com`                                   |
| `CLOUDINARY_URL`      | ✓   |     |     | `cloudinary://key:secret@cloud`                              |
| `RESEND_API_KEY`      | ✓   |     |     | from resend.com                                              |
| `MAIL_FROM`           | ✓   |     |     | `Qup Dating <noreply@qupda.com>`                             |
| `KLIPY_API_KEY`       | ✓   |     |     | from partner.klipy.com                                       |
| `LIVEKIT_URL`         | ✓   |     |     | `wss://<project>.livekit.cloud` (video calls)                |
| `LIVEKIT_API_KEY`     | ✓   |     |     | cloud.livekit.io → Settings → Keys                           |
| `LIVEKIT_API_SECRET`  | ✓   |     |     | same place; never in the website or the app                  |
| `SENTRY_DSN`          | ✓   | ✓   |     | Sentry project DSN (API project on the API, Next.js on Vercel) |
| `NEXT_PUBLIC_SENTRY_DSN` |  | ✓   |     | the Next.js project's DSN                                    |
| `EXPO_PUBLIC_SENTRY_DSN` |  |     | ✓   | the React Native project's DSN, in `eas.json`                 |
| `SIGHTENGINE_API_USER` | ✓  |     |     | sightengine.com → API keys                                   |
| `SIGHTENGINE_API_SECRET` | ✓ |    |     | same place (secret)                                          |
| `GOOGLE_CLIENT_IDS`   | ✓   |     |     | Web, iOS and Android client IDs, comma-separated             |
| `APPLE_CLIENT_IDS`    | ✓   |     |     | `com.qup.dating`                                             |
| `APPLE_TEAM_ID`       | ✓   |     |     | `Z4P9762QN5`                                                 |
| `APPLE_KEY_ID`        | ✓   |     |     | the Sign in with Apple key's ID                              |
| `APPLE_PRIVATE_KEY`   | ✓   |     |     | the `.p8` file's text (secret)                               |
| `API_URL`             |     | ✓   |     | `https://qup-dating-o7fmd.ondigitalocean.app`                               |
| `NEXT_PUBLIC_API_URL` |     | ✓   |     | `https://qup-dating-o7fmd.ondigitalocean.app`                               |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` |   | ✓   |     | the Web client ID                                     |
| `EXPO_PUBLIC_API_URL` |     |     | ✓   | set in `eas.json`                                            |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | |   | ✓   | the Web client ID                                            |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | |   | ✓   | the iOS client ID                                            |
| `EXPO_PUBLIC_WEB_URL` |     |     | ✓   | set in `eas.json`                                            |

## Before the public launch

- [ ] The whole test round in `LAUNCH-TESTING.md` is ticked off, on two phones and the website, against production

- [ ] Production secrets are new (not the development ones) and none has been in a screenshot or a commit
- [ ] No seed profiles in the production database (the API's start log warns if there are)
- [ ] `https://qup-dating-o7fmd.ondigitalocean.app/api/health` answers, and the website signs up, chats and calls against it
- [ ] Google sign-in: production origin on the Web client, and an Android client with the Play signing SHA-1
- [ ] Sign in with Apple key on the API (`APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`), so deleted accounts are revoked

- [ ] Company details and contact email in `apps/web/src/lib/legal.js`
- [ ] Data processing agreements with MongoDB, DigitalOcean, Vercel, Cloudinary, Resend, KLIPY, LiveKit, Sentry and Sightengine
- [ ] Sentry DSNs set, and a test error shows up in Sentry; photo checks on (Sightengine keys), and someone checks Admin → Photos daily
- [ ] How long handled reports are kept
- [ ] A lawyer has read the privacy policy and terms
- [ ] At least one admin who checks reports, verification selfies and held photos every day
