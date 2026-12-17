// apps/web/src/app/delete-account/page.jsx
// Public page on how to delete a Qup Dating account and what happens to the data. Google Play asks for a link
// like this in the store listing; it works without signing in. Keep it in step with the privacy policy.
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Delete your account – Qup Dating" };

const mail = <a href={`mailto:${LEGAL.email}?subject=Delete%20my%20Qup%20Dating%20account`}>{LEGAL.email}</a>;

const summary = [
  "You can delete your Qup Dating account yourself at any time, in the app or on this website. It takes a minute.",
  "Your profile, photos, likes, matches and messages are deleted right away. This can't be undone.",
  `If you can't sign in, email ${LEGAL.email} from the address you use for Qup Dating, and we delete it for you.`,
];

const sections = [
  {
    id: "app",
    title: "In the app",
    body: (
      <ol>
        <li>Open Qup Dating and go to the Profile tab.</li>
        <li>Scroll to the bottom and tap Delete account.</li>
        <li>Enter your password to confirm. Accounts made with Google or Apple don&apos;t need one.</li>
      </ol>
    ),
  },
  {
    id: "website",
    title: "On the website",
    body: (
      <ol>
        <li>
          <Link href="/sign-in">Sign in</Link> and open your profile.
        </li>
        <li>Scroll to the bottom and choose Delete account.</li>
        <li>Enter your password to confirm. Accounts made with Google or Apple don&apos;t need one.</li>
      </ol>
    ),
  },
  {
    id: "email",
    title: "By email",
    body: (
      <p>
        If you can&apos;t sign in, send an email to {mail} from the email address of your account, and write that you want it deleted. We may ask you
        to confirm that the account is yours. We delete it within 30 days and tell you when it&apos;s done.
      </p>
    ),
  },
  {
    id: "deleted",
    title: "What is deleted",
    body: (
      <ul>
        <li>Your profile: name, birth date, photos, prompts, interests and settings.</li>
        <li>Your likes and blocks, both the ones you sent and the ones you got.</li>
        <li>Your matches and every message in them, including what the other person wrote and photos sent in those chats.</li>
        <li>Any verification selfie that is still waiting to be reviewed.</li>
        <li>The devices registered for push notifications.</li>
        <li>If you signed in with Apple, our access to your Apple ID is withdrawn.</li>
      </ul>
    ),
  },
  {
    id: "kept",
    title: "What we keep, and for how long",
    body: (
      <ul>
        <li>
          Reports you sent and reports about you are kept for as long as we need them to finish handling them and protect other people. They then
          show &quot;Deleted account&quot; instead of your profile.
        </li>
        <li>If an account was banned, we keep that it is banned, so the same person can&apos;t simply sign up again.</li>
        <li>Copies in backups disappear when the backups are replaced.</li>
      </ul>
    ),
  },
  {
    id: "questions",
    title: "Questions",
    body: (
      <p>
        Read the <Link href="/privacy">privacy policy</Link> for everything about your data, or write to {mail}.
      </p>
    ),
  },
];

export default function DeleteAccountPage() {
  return <LegalPage title="Delete your account" summary={summary} sections={sections} other={{ href: "/privacy", key: "legal.privacy" }} />;
}
