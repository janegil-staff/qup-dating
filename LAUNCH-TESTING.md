# LAUNCH-TESTING.md

A test round before launch, against **production** (after the steps in `DEPLOY.md`). It takes about two hours.

You need:

- **Phone A**: an iPhone with the TestFlight build (made after video calls, Sentry and the latest changes).
- **Phone B**: an Android phone with the Play internal-testing build, or a second iPhone.
- **Laptop**: the website `https://dating.qupda.com` in a normal and a private window.
- **Two new accounts** (A and B), with real email addresses you can read, plus your admin account.

Tick each box. If something fails, note what you did, the device and the time: Sentry (Issues) usually shows the error too.

## 0. Before you start

- [ ] `https://qup-dating-o7fmd.ondigitalocean.app/api/health` answers `{"ok":true}`
- [ ] The API's start log on DigitalOcean has **no** warnings about missing settings, and none about seed profiles
- [ ] Signed in as admin on the website, open `https://dating.qupda.com/api/admin/test-error`: it shows an error, and a new issue
      "Test error from the admin area" appears in Sentry (API project) within a minute
- [ ] On the website, open the browser console and run `setTimeout(() => { throw new Error("Website test") })`: it shows up in
      Sentry (Next.js project)

## 1. Sign-up and sign-in

| | Phone A | Phone B | Website |
|---|---|---|---|
| Sign up with email (gender asked, "Show me" set to match) | [ ] | [ ] | [ ] |
| Continue with Google | [ ] | [ ] | [ ] |
| Sign in with Apple (iPhone; website if set up) | [ ] | | [ ] |
| Sign out and in again | [ ] | [ ] | [ ] |
| Forgot password: email arrives (from noreply@qupda.com), link works | [ ] | | [ ] |
| Confirm email (optional): the 6-digit code works, "Email confirmed" badge shows | [ ] | | [ ] |
| Swipe right on Discover doesn't go back to the welcome screen (iPhone) | [ ] | | |

## 2. Guided setup and profile

- [ ] A new account goes through the setup: photos, interests (at least 3), what you're looking for, one prompt, "You're ready"
- [ ] "Do this later" skips it, and it never shows again
- [ ] Add 3 photos, make another one the main photo, delete one
- [ ] Prompts, interests, height, job, languages are saved and show in "See how others see me"
- [ ] Location: "Use my location" and typing a city both work; "Worldwide" on and off
- [ ] Verification selfie: send one; as admin, approve it under Admin → Verifications; the badge shows on the profile

## 3. Photo checks (needs the Sightengine keys)

- [ ] An ordinary photo is shown at once
- [ ] A swimsuit or underwear photo: either shown, or "Being checked" for the owner and **not** visible to others
- [ ] Admin → Photos shows held photos with scores; **Allow** shows it to others; **Remove** deletes it and the owner gets a notification
- [ ] Without the keys (test on a staging copy, or skip): photos are shown at once, as before

## 4. Discover, Likes and matches

- [ ] A and B see each other in Discover (put them near each other, or Worldwide on)
- [ ] Like, pass, super like, undo; a comment on a photo or prompt arrives with the like
- [ ] Today's picks loads
- [ ] B sees A under Likes (with the count on the tab); liking back makes a match, with the celebration on both
- [ ] The match shows under **Matches** (new matches) on both, then moves to **Messages** after the first message

## 5. Chat

- [ ] Messages arrive live both ways; the unread count shows on **Messages** (tab, top bar on the laptop, app icon on iPhone)
- [ ] Opening the chat clears the count on all devices
- [ ] "typing…" and "Seen" work
- [ ] Photo, GIF and reactions (double-tap/double-click for ❤️)
- [ ] With the app closed, a message gives a push notification; tapping it opens the chat
- [ ] **Blurred photo**: send a revealing photo (with the Sightengine keys set): the other side sees it blurred with
      "Tap to view" and "Report"; the sender sees "Shown blurred to …"
- [ ] **Scam warning**: B writes "Let's move to WhatsApp" early in the chat: A sees "Stay safe" under it, with Report. Writing a
      phone number yourself shows the tip above the message box

## 6. Video calls (needs the LiveKit keys)

Before calling, both must have written in the chat.

| Caller → callee | Rings | Video both ways | Sound both ways | Hang up ends both |
|---|---|---|---|---|
| Website → Phone A | [ ] | [ ] | [ ] | [ ] |
| Phone A → Website | [ ] | [ ] | [ ] | [ ] |
| Phone A → Phone B (iPhone → Android) | [ ] | [ ] | [ ] | [ ] |
| Phone B → Phone A (Android → iPhone) | [ ] | [ ] | [ ] | [ ] |
| Website → Website (two browsers) | [ ] | [ ] | [ ] | [ ] |

- [ ] Mute, camera off/on, switch camera (phones)
- [ ] Decline: the caller sees "… can't talk right now"; no answer for 30 s: "No answer", and "Missed video call" in the chat
- [ ] With the app closed, a call gives a push ("… is video calling you"); opening the app shows the incoming call
- [ ] Locking the phone during a call: the sound goes on
- [ ] "Report" in a call ends it, reports and blocks
- [ ] Settings → Video calls off: the other side's button shows "… doesn't take video calls"

## 7. Safety

- [ ] Report from Discover, from a chat's menu, from a blurred photo and from a scam warning: reason and details arrive under
      Admin → Reports, and the person is blocked (they disappear for the reporter)
- [ ] Block from a chat: the chat disappears for both
- [ ] Unmatch: the chat disappears for both, they don't see each other again
- [ ] As admin: resolve a report (dismiss / remove photos / ban); a banned account is signed out and can't sign in

## 8. Settings and account

- [ ] Notifications on/off per kind (messages, matches, likes) are respected
- [ ] "Show when I'm active" off: the other side sees no green dot or "Active now"
- [ ] Pause my profile: you disappear from Discover and Today's picks; chats keep working; unpause brings you back
- [ ] Change password (other devices are signed out), change email (code to the new address)
- [ ] "Email me my data": the export arrives
- [ ] Language: switch to another language, and to Arabic or Hebrew (right-to-left layout is right); light and dark mode
- [ ] **Delete account** (do this last, with account B): everything is gone for A too (match, chat); a Sign in with Apple
      account is revoked

## 9. Website on a phone

- [ ] On a phone's browser: the tab bar at the bottom, settings gear at the top, nothing cut off
- [ ] The chat fills the screen without the tab bar; the keyboard doesn't hide the message box
- [ ] Discover cards fit above the tab bar

## 10. Store review readiness

- [ ] A demo account in production with photos, a match and a chat (for App Review and Google Play), its login in the review notes
- [ ] Privacy policy and terms open from the app and the website; company details are filled in (`legal.js`)
- [ ] App Store privacy labels and Google Play Data safety match `DEPLOY.md`
- [ ] Screenshots for the stores (6.9" iPhone, and Android phone)

When everything is ticked: you're ready to submit.
