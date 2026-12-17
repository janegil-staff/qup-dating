// apps/web/src/app/terms/page.jsx
// Terms of use. Written to match how Qup Dating works today; have them reviewed before launch.
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Terms of use – Qup Dating" };

const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;

const summary = [
  "You must be 18 or older, use your own photos and have only one account.",
  "Be respectful. Harassment, hate, spam, fake profiles and anything involving minors are not allowed.",
  "You can report and block anyone. Our moderators can remove photos or ban accounts that break these rules.",
  "Qup Dating is free. You can delete your account at any time.",
];

const sections = [
  {
    id: "agreement",
    title: "This agreement",
    body: (
      <p>
        These terms are an agreement between you and {LEGAL.company}, {LEGAL.city}, about using Qup Dating in the app and on the website. By creating an
        account you accept them. Our <Link href="/privacy">privacy policy</Link> explains how we handle your data.
      </p>
    ),
  },
  {
    id: "who",
    title: "Who can use Qup Dating",
    body: (
      <ul>
        <li>You must be at least 18 years old.</li>
        <li>You may have one account, and only for yourself.</li>
        <li>The information in your profile must be true, including your age.</li>
        <li>You may not use Qup Dating if we have banned you before, or if you have been convicted of a sexual offence.</li>
      </ul>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <p>
        Keep your password to yourself; you are responsible for what happens in your account. If you think someone else has used it, reset your
        password, which signs out every device. You can delete your account at any time under Profile → Delete account.
      </p>
    ),
  },
  {
    id: "rules",
    title: "Community rules",
    body: (
      <>
        <p>To keep Qup Dating a good place to meet people, you may not:</p>
        <ul>
          <li>harass, threaten, bully or insult anyone, or keep contacting someone who has said no,</li>
          <li>post hateful content about people because of who they are,</li>
          <li>send sexual messages or images to someone who hasn&apos;t clearly said yes to them, or post nudity in your photos,</li>
          <li>post anything that involves or sexualises minors,</li>
          <li>use photos of someone else, pretend to be someone else, or make a fake profile,</li>
          <li>send spam, advertise, sell things, ask for money, or send people to other sites or schemes,</li>
          <li>do anything illegal, or help others do it,</li>
          <li>try to get around a block or a ban, collect other people&apos;s data, or interfere with how Qup Dating works.</li>
        </ul>
      </>
    ),
  },
  {
    id: "moderation",
    title: "Reports and moderation",
    body: (
      <>
        <p>
          You can report or block anyone from their profile or your chat. Reporting someone also blocks them. Our moderators review reports, and may
          read the chat between you and the person you reported to do so.
        </p>
        <p>When someone breaks these rules, we may:</p>
        <ul>
          <li>remove their photos,</li>
          <li>ban their account, which signs them out, hides them from everyone and ends their matches.</li>
        </ul>
        <p>
          We usually act after a report, but we may act on our own when someone&apos;s safety is at risk. If we have reason to believe a crime has been
          committed, we may contact the police. If you think we got a decision about you wrong, write to {mail} and we will look at it again.
        </p>
      </>
    ),
  },
  {
    id: "verified",
    title: "Verified profiles",
    body: (
      <>
        <p>
          You can ask to have your profile verified by sending a selfie in a pose we choose. A moderator compares it with your profile photos and
          approves it or turns it down. Approved profiles show a blue check.
        </p>
        <p>
          The check means that the person in the selfie looked like the person in the photos when we compared them. It doesn&apos;t confirm a name,
          age or anything else about someone, and it isn&apos;t a background check. Sending someone else&apos;s selfie or photos breaks these terms.
        </p>
      </>
    ),
  },
  {
    id: "content",
    title: "Your photos and texts",
    body: (
      <p>
        What you post stays yours. You give {LEGAL.company} permission to store, show and process it as needed to run Qup Dating, for as long as it is
        in the service. You must have the right to post it. The permission ends when you delete the content or your account, except for what we keep as
        described in the <Link href="/privacy">privacy policy</Link>.
      </p>
    ),
  },
  {
    id: "meeting",
    title: "Meeting people",
    body: (
      <>
        <p>
          We don&apos;t do background checks, and we can&apos;t promise that people are who they say they are, even when their profile is verified.
          Take care when you meet someone from Qup Dating:
        </p>
        <ul>
          <li>meet in a public place the first times, and get there and home on your own,</li>
          <li>tell a friend where you are going,</li>
          <li>never send money to someone you only know from the app,</li>
          <li>report anyone who makes you feel unsafe. In an emergency, call 112.</li>
        </ul>
      </>
    ),
  },
  {
    id: "service",
    title: "The service",
    body: (
      <p>
        Qup Dating is free. We work to keep it running and safe, but we can&apos;t promise that it is always available, free of errors, or that you
        will get matches. We may change, add or remove features, and we may close Qup Dating; if we do, we will tell you in good time.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Responsibility",
    body: (
      <p>
        We are not responsible for what other people write or do, in or outside Qup Dating, or for indirect losses. Nothing in these terms limits your
        rights as a consumer under Norwegian law, or our responsibility where the law doesn&apos;t allow it to be limited.
      </p>
    ),
  },
  {
    id: "ending",
    title: "Ending the agreement",
    body: (
      <p>
        You can end this agreement at any time by deleting your account. We can end it, or suspend your account, if you break these terms. In serious
        cases we may do so without warning.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        When we change these terms, we update the date at the top. If a change matters for you, we tell you in the app or by email before it takes
        effect. If you keep using Qup Dating after that, the new terms apply.
      </p>
    ),
  },
  {
    id: "law",
    title: "Law and disputes",
    body: (
      <p>
        Norwegian law applies. If we disagree, we would like to hear from you first at {mail}. As a consumer you can also get help from Forbrukerrådet
        (the Norwegian Consumer Council). Disputes that can&apos;t be solved go to Oslo District Court (Oslo tingrett), unless consumer law gives you the
        right to use the court where you live.
      </p>
    ),
  },
];

export default function TermsPage() {
  return <LegalPage title="Terms of use" summary={summary} sections={sections} other={{ href: "/privacy", key: "legal.privacy" }} />;
}
