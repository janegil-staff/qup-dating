# DEPLOY.md

How Qup Dating goes live:

| Part    | Where                                | Address                        |
| ------- | ------------------------------------ | ------------------------------ |
| API     | DigitalOcean App Platform, Amsterdam | `https://api.dating.qupda.com` |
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
5. Check: `https://api.dating.qupda.com/api/health` answers `{"ok":true}`. If the app won't start, the log lists the settings that are missing or unsafe.

Keep `instance_count: 1`. Real-time chat and the rate limits live in the server's memory, so a second instance would split them.

_On a Droplet instead:_ Node 22 + PM2 + nginx with Certbot. Use `npm ci --workspace=@qup-dating/api --omit=dev` and `npm start -w @qup-dating/api`. Have nginx forward websockets (`Upgrade`/`Connection` headers) and set the visitor's address in a header (`proxy_set_header X-Real-IP $remote_addr;`). Then use `CLIENT_IP_HEADER=x-real-ip`.

## 3. Email: Resend

1. resend.com → Domains → add `qupda.com` and put the DNS records it shows (SPF, DKIM) in your DNS.
2. Once verified, create an API key → `RESEND_API_KEY`. `MAIL_FROM` is already `Qup Dating <noreply@qupda.com>`.

## 4. Website: Vercel

1. Add New → Project → this GitHub repo. **Root Directory: `apps/web`**. Vercel finds Next.js and the npm workspace.
2. Environment variables (Production):
   - `API_URL` = `https://api.dating.qupda.com`
   - `NEXT_PUBLIC_API_URL` = `https://api.dating.qupda.com`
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

## 5. First admin

From your computer, against the production database:

```bash
MONGODB_URI="<production URI>" npm run admin -w apps/api -- you@qupda.com
```

Sign up on the website with that email first. `npm run seed` refuses to run in production on purpose: the test accounts share one known password.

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

- Age rating 18+, and say in the review notes that it's a dating app.
- Privacy policy URL: `https://dating.qupda.com/privacy`. Terms: `https://dating.qupda.com/terms`.
- Account deletion is under Profile → Delete account. Report and block are on every profile and in every chat (guideline 1.2 for user content).
- Give the reviewers a test account in the production database, with a photo and a match to chat with.
- Google Play's Data safety form should match the privacy policy: name, email, birth date, photos, approximate location, messages; nothing sold, nothing used for ads.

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
| `GOOGLE_CLIENT_IDS`   | ✓   |     |     | Web, iOS and Android client IDs, comma-separated             |
| `APPLE_CLIENT_IDS`    | ✓   |     |     | `com.qup.dating`                                             |
| `APPLE_TEAM_ID`       | ✓   |     |     | `Z4P9762QN5`                                                 |
| `APPLE_KEY_ID`        | ✓   |     |     | the Sign in with Apple key's ID                              |
| `APPLE_PRIVATE_KEY`   | ✓   |     |     | the `.p8` file's text (secret)                               |
| `API_URL`             |     | ✓   |     | `https://api.dating.qupda.com`                               |
| `NEXT_PUBLIC_API_URL` |     | ✓   |     | `https://api.dating.qupda.com`                               |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` |   | ✓   |     | the Web client ID                                     |
| `EXPO_PUBLIC_API_URL` |     |     | ✓   | set in `eas.json`                                            |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | |   | ✓   | the Web client ID                                            |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | |   | ✓   | the iOS client ID                                            |
| `EXPO_PUBLIC_WEB_URL` |     |     | ✓   | set in `eas.json`                                            |

## Before the public launch

- [ ] Company details and contact email in `apps/web/src/lib/legal.js`
- [ ] Data processing agreements with MongoDB, DigitalOcean, Vercel, Cloudinary, Resend, KLIPY and LiveKit
- [ ] How long handled reports are kept
- [ ] A lawyer has read the privacy policy and terms
- [ ] At least one admin who checks reports and verification selfies every day
