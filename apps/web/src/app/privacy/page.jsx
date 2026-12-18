// apps/web/src/app/privacy/page.jsx
// Privacy policy. Written from what the code does; have it reviewed before launch.
// Keep it in step with the app: if you add analytics, a new provider or new data, update this page.
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Privacy policy – Qup Dating" };

const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;

const summary = [
  "We collect what a dating app needs: your profile, photos, rough location, likes, matches and messages.",
  "Other people see your profile and how far away you are in whole kilometres, never your exact location or your email.",
  "If you choose to verify your profile, a person on our team compares your selfie with your photos, and we delete the selfie right after.",
  "We don't sell your data, show ads or use tracking or analytics tools.",
  "You can delete your account at any time in the app or on the website. That deletes your profile, photos, likes, matches and messages.",
  "You have rights under the GDPR, and you can complain to Datatilsynet, the Norwegian Data Protection Authority.",
];

const sections = [
  {
    id: "who",
    title: "Who we are",
    body: (
      <>
        <p>
          Qup Dating is run by {LEGAL.company}
          {LEGAL.orgNumber && ` (organisation number ${LEGAL.orgNumber})`}, {LEGAL.city}, {LEGAL.country}. We are the controller of your personal data
          under the EU General Data Protection Regulation (GDPR), which applies in Norway through the EEA Agreement and the Norwegian Personal Data
          Act.
        </p>
        <p>Write to {mail} about anything in this policy.</p>
      </>
    ),
  },
  {
    id: "what",
    title: "What we collect",
    body: (
      <>
        <ul>
          <li>
            <strong>Account:</strong> your name, email address, date of birth (to check that you are 18 or older) and password. We store the password
            only as a one-way hash, so nobody at Qup DA can read it. If you continue with Google or Apple instead, we get your name, your email address
            (with Apple, it can be a private relay address that forwards to you) and an ID for your account with them, and no password.
          </li>
          <li>
            <strong>Profile:</strong> your photos, bio, prompts and your answers, interests, height, job, what you are looking for, the languages you
            speak, gender, the genders you are interested in, the age range and distance you search in, and the language of the app.
          </li>
          <li>
            <strong>Location:</strong> where you are, so people near you can find you. You choose: the city you pick (we store its centre), or, if
            you tap &quot;Use my location&quot; and allow it, your phone&apos;s or browser&apos;s location, rounded to about 1 km, with the name of the
            nearest town. A location from your phone is updated when you open the app, but only if you have allowed it. We use it only to show people
            near you and how far away they are. City names come from GeoNames (geonames.org, CC BY 4.0).
          </li>
          <li>
            <strong>Activity:</strong> who you like, super like and pass on, the comment you add to a like and the prompt or photo it is about, your
            matches, your messages (text, photos and GIFs) and reactions, when you read them, and when you were last active.
          </li>
          <li>
            <strong>Video calls:</strong> who called whom, when, how long the call lasted, and whether it was answered, missed or declined (this also
            shows as a line in your chat). The picture and sound go through LiveKit while you talk and are never recorded or stored, by us or by LiveKit.
            You can turn video calls off in Settings.
          </li>
          <li>
            <strong>Verification:</strong> if you ask to have your profile verified, the selfie you send, the pose we asked for, and the outcome:
            approved, or the reason it wasn&apos;t, with the time and the moderator who decided. We delete the selfie as soon as it has been reviewed.
          </li>
          <li>
            <strong>Photo checks:</strong> for each new profile photo, the result of the automatic check (scores for nudity and violence), and
            a moderator&apos;s decision if it was held back. A photo that is held back is shown only to you until a moderator has looked at it. For
            photos sent in chats, only whether it is shown blurred.
          </li>
          <li>
            <strong>Safety:</strong> reports you send, reports about you, people you block, and the decisions and notes of our moderators.
          </li>
          <li>
            <strong>Devices:</strong> a push notification token for each phone you use the app on. On the website we use two cookies that are needed for
            it to work: one keeps you signed in, the other remembers your language. We use no other cookies.
          </li>
          <li>
            <strong>Technical data:</strong> our hosting providers keep short-lived logs with IP addresses and times, to run the service and stop abuse.
            When something goes wrong in the app or on the website, an error report is sent: what failed and where, the app or browser version, the
            type of device, and your account ID. It never includes your messages, photos or what you typed.
          </li>
        </ul>
        <p>
          We don&apos;t use advertising or tracking pixels. On the website we count visits with our own tool, without cookies: which pages are
          viewed (without the IDs of chats or profiles), which site a visitor came from, the country, and the type of device and browser. Your IP
          address isn&apos;t stored, and a visitor is counted with a code that changes every day, so nobody can be followed from one day to the next.
          The app doesn&apos;t count visits.
        </p>
      </>
    ),
  },
  {
    id: "sensitive",
    title: "Information about your sexual orientation",
    body: (
      <>
        <p>
          The genders you say you are interested in can reveal your sexual orientation, and you may share other sensitive things in your bio or
          messages. The GDPR gives this kind of information extra protection.
        </p>
        <p>
          We only process it because you choose to add it to your profile, which is your explicit consent, and only to show you to the right people. You
          can change or remove it in your profile at any time.
        </p>
        <p>
          A verification selfie is a photo of your face. We don&apos;t run it through face recognition or make a face template from it: a person on
          our team compares it with your profile photos by eye. That means we don&apos;t process biometric data about you.
        </p>
      </>
    ),
  },
  {
    id: "why",
    title: "Why we use it, and our legal basis",
    body: (
      <ul>
        <li>
          <strong>To run Qup Dating for you:</strong> your account, profile, matching, chat and password reset emails. The legal basis is our agreement
          with you, the <Link href="/terms">terms of use</Link> (GDPR article 6(1)(b)).
        </li>
        <li>
          <strong>Your phone&apos;s location and push notifications:</strong> your consent, which you give and can take back in your phone&apos;s
          settings (article 6(1)(a)). You never have to share your phone&apos;s location: you can pick your city instead.
        </li>
        <li>
          <strong>Who you are interested in:</strong> your explicit consent (articles 6(1)(a) and 9(2)(a)).
        </li>
        <li>
          <strong>Verified profiles:</strong> your consent, which you give by choosing to send a selfie (article 6(1)(a)). Verification is optional, and
          you can write to us to take the check mark and the stored outcome away.
        </li>
        <li>
          <strong>Safety and moderation:</strong> handling reports, removing photos, banning accounts and keeping banned people from coming back. The
          legal basis is our legitimate interest, and yours, in a safe service (article 6(1)(f)).
        </li>
        <li>
          <strong>Security:</strong> limiting how often someone can try to sign in or request emails, and keeping logs. This is also our legitimate
          interest (article 6(1)(f)).
        </li>
      </ul>
    ),
  },
  {
    id: "who-sees",
    title: "Who can see what",
    body: (
      <ul>
        <li>
          <strong>People in Discover</strong> see your name, age, photos, bio, prompts, interests, height, job, what you are looking for, the
          languages you speak, gender, whether your profile is verified, and how far away you are in whole kilometres.
        </li>
        <li>
          <strong>People you like</strong> see in Likes You that you liked them, and the comment you added and what it is about. A super like shows
          them that you super liked them.
        </li>
        <li>
          <strong>Your matches</strong> also see your messages to them, whether you are online or when you were last active, and when you have read
          their messages.
        </li>
        <li>
          <strong>Moderators</strong> at Qup DA see the profiles involved, the report, earlier reports and the chat between the two people when they
          handle a report, and your verification selfie next to your profile photos when they review it.
        </li>
        <li>Nobody else sees your email address, date of birth or exact location.</li>
      </ul>
    ),
  },
  {
    id: "providers",
    title: "Companies that help us",
    body: (
      <>
        <p>These companies process data for us under data processing agreements, and only to provide their service:</p>
        <ul>
          <li>MongoDB (MongoDB Atlas): our database.</li>
          <li>DigitalOcean: runs our servers.</li>
          <li>Vercel: runs the website.</li>
          <li>
            Cloudinary: stores and delivers photos. Verification selfies are stored so that only signed links our moderators get can show them.
          </li>
          <li>
            KLIPY: GIF search in the chat. Your search words, the language of the app and a code that stays the same for you but can&apos;t be traced
            back to your account (not your name, email or account ID) go to KLIPY through our server. The GIFs themselves load from KLIPY, so KLIPY sees your device&apos;s IP address when one is shown.
          </li>
          <li>Resend: sends emails, such as password reset links.</li>
          <li>Sentry: receives the error reports described above, so we can fix problems. Stored in the EU.</li>
          <li>
            Sightengine: checks each new profile photo for nudity and violence before others can see it, and each photo sent in a chat, so one that
            may contain nudity is shown blurred until the other person chooses to see it. The photo is sent by its link and isn&apos;t kept by
            Sightengine after the check.
          </li>
          <li>
            LiveKit: carries the picture and sound of video calls between the two of you, without recording them. LiveKit sees the IP addresses of the
            devices in the call.
          </li>
          <li>Expo, Apple and Google: deliver push notifications to your phone.</li>
          <li>Google and Apple: sign you in, if you choose &quot;Continue with Google&quot; or &quot;Sign in with Apple&quot;.</li>
        </ul>
        <p>
          Some of these companies are based in, or store data in, the United States. Where data leaves the EEA, the transfer relies on the EU–US Data
          Privacy Framework or the EU Standard Contractual Clauses.
        </p>
      </>
    ),
  },
  {
    id: "how-long",
    title: "How long we keep it",
    body: (
      <ul>
        <li>
          We keep your data while you have an account. You can delete it at any time: see <Link href="/delete-account">how to delete your account</Link>.
        </li>
        <li>
          When you delete your account, we delete your profile, uploaded photos, likes, blocks and matches right away, together with every message in
          those matches, including what the other person wrote and photos sent in them, and any verification selfie that is still waiting. Copies in
          backups disappear when the backups are replaced.
        </li>
        <li>
          Reports you sent and reports about you are kept after deletion for as long as we need them to finish handling them and protect other people.
        </li>
        <li>If we ban an account, we keep it as banned so the same person can&apos;t simply sign up again.</li>
        <li>
          A verification selfie is deleted as soon as a moderator has reviewed it. We keep the outcome while you have an account, so the check mark can
          stay on your profile.
        </li>
        <li>Password reset links stop working after one hour or after use. Push tokens are removed when you sign out or delete your account.</li>
      </ul>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>You have the right to:</p>
        <ul>
          <li>get a copy of the data we have about you, and to get it in a format you can take elsewhere,</li>
          <li>correct it (most of it you can change yourself in your profile),</li>
          <li>delete it (Profile → Delete account, in the app or on the website),</li>
          <li>object to how we use it, or ask us to restrict it,</li>
          <li>take back any consent you gave, without affecting what we did before.</li>
        </ul>
        <p>
          Write to {mail} from the email address on your account, and we will answer within one month. If you think we handle your data wrongly, you
          can complain to <a href="https://www.datatilsynet.no/en/">Datatilsynet</a>, the Norwegian Data Protection Authority.
        </p>
      </>
    ),
  },
  {
    id: "age",
    title: "Age limit",
    body: <p>Qup Dating is only for people who are 18 or older. If we learn that someone under 18 has an account, we delete it.</p>,
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Everything travels over encrypted connections. Passwords are stored only as hashes, password reset links work once, and only a few people at
        Qup DA can see reported profiles. No system is perfectly safe, so if something goes wrong that puts your data at risk, we will tell you and
        Datatilsynet as the law requires.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: <p>When we change this policy, we update the date at the top. If a change matters for you, we tell you in the app or by email first.</p>,
  },
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy policy" summary={summary} sections={sections} other={{ href: "/terms", key: "legal.terms" }} />;
}
