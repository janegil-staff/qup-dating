// apps/web/src/app/child-safety/page.jsx
// Public child safety standards for Qup Dating. Google Play asks every dating and social app for a link to a page
// like this; it works without signing in. Keep it in step with the terms and with how reports are handled in Admin.
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Child safety standards – Qup Dating" };

const mail = <a href={`mailto:${LEGAL.email}?subject=Child%20safety`}>{LEGAL.email}</a>;

const summary = [
  "Qup Dating is for adults only. Nobody under 18 may use it.",
  "We have zero tolerance for child sexual abuse and exploitation (CSAE), including child sexual abuse material (CSAM).",
  "Anyone can report a profile or a message in the app. Reports about children are handled first, and we report CSAM to the authorities.",
];

const sections = [
  {
    id: "standards",
    title: "Our standards",
    body: (
      <>
        <p>On Qup Dating it is forbidden to:</p>
        <ul>
          <li>share, ask for or link to sexual images or videos of anyone under 18 (CSAM);</li>
          <li>sexualise children in any way, in photos, profile text or messages;</li>
          <li>groom, contact or try to meet a child for sexual purposes, or help someone else do it;</li>
          <li>use the app if you are under 18, or make a profile for someone who is.</li>
        </ul>
        <p>
          Breaking these rules means the account is banned at once and permanently. These standards are part of our{" "}
          <Link href="/terms">terms of use</Link>.
        </p>
      </>
    ),
  },
  {
    id: "age",
    title: "Adults only",
    body: (
      <ul>
        <li>Everyone gives their birth date when they sign up, also with Google or Apple. Under 18 can&apos;t make an account.</li>
        <li>Profiles that look like they belong to a child can be reported as &quot;Seems to be under 18&quot;, and are reviewed by a moderator.</li>
        <li>Accounts that belong to someone under 18 are removed.</li>
      </ul>
    ),
  },
  {
    id: "photos",
    title: "Photos are checked",
    body: (
      <p>
        Every new profile photo is checked automatically for nudity before others can see it. Photos that may break the rules are held back until a
        moderator has looked at them.
      </p>
    ),
  },
  {
    id: "report",
    title: "How to report",
    body: (
      <>
        <p>In the app or on the website:</p>
        <ol>
          <li>Open the profile, or the chat with the person.</li>
          <li>Choose Report.</li>
          <li>Choose &quot;Seems to be under 18&quot;, or the reason that fits best, and add what you saw. The person is blocked at the same time.</li>
        </ol>
        <p>
          You can also write to {mail}, without an account. If a child is in danger right now, contact the police where you are first (in Norway:
          112).
        </p>
      </>
    ),
  },
  {
    id: "handling",
    title: "What we do",
    body: (
      <ul>
        <li>Reports about children are reviewed first, as quickly as we can.</li>
        <li>We remove the content and ban the account. Banned people can&apos;t simply sign up again.</li>
        <li>
          We report child sexual abuse material to the National Center for Missing &amp; Exploited Children (NCMEC) and to the police (in Norway:
          Kripos), and keep what the law requires for that.
        </li>
        <li>We follow the child safety laws that apply to us, and work with the authorities when they ask.</li>
      </ul>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        {LEGAL.company}, {LEGAL.city}, {LEGAL.country}. Questions about child safety and these standards: {mail}. This is the contact we have given
        to Google Play for child safety.
      </p>
    ),
  },
];

export default function ChildSafetyPage() {
  return <LegalPage title="Child safety standards" summary={summary} sections={sections} other={{ href: "/terms", key: "legal.terms" }} />;
}
