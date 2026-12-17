// apps/web/src/components/legal/LegalPage.jsx
// Shared layout for /privacy and /terms: a readable column, a short summary first, contents on wide screens.
import Link from "next/link";
import { MESSAGES } from "@qup-dating/shared/messages";
import { createT } from "@qup-dating/shared/i18n";
import { getLocale } from "@/lib/locale";
import { LEGAL } from "@/lib/legal";
import { HeartLogo } from "@/components/landing/Icons";

export async function LegalPage({ title, summary, sections, other }) {
  const { locale } = await getLocale();
  const t = createT(MESSAGES[locale]);

  return (
    <div className="min-h-dvh bg-blush font-sans text-plum">
      <header className="border-b border-petal/80 bg-blush/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-4">
          <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight" dir="ltr">
            <HeartLogo className="h-7 w-8" />
            <span>
              Qup <span className="text-rose">Dating</span>
            </span>
          </Link>
          <Link href={other.href} className="ms-auto text-sm font-medium text-plum/70 underline-offset-4 hover:text-rose hover:underline">
            {t(other.key)}
          </Link>
        </div>
      </header>

      <main lang="en" dir="ltr" className="mx-auto max-w-6xl px-6 pb-24 pt-12 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Contents" className="hidden lg:block">
          <ol className="sticky top-8 space-y-2 border-s border-petal ps-4 text-sm">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-plum/60 hover:text-rose">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="max-w-[68ch]">
          {locale !== "en" && (
            <p lang={locale} dir="auto" className="mb-6 rounded-2xl bg-white/70 px-4 py-3 text-sm text-plum/70 ring-1 ring-petal">
              {t("legal.englishOnly")}
            </p>
          )}
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{title}</h1>
          <p className="mt-3 text-plum/60">
            Last updated {LEGAL.updated}. {LEGAL.company}
            {LEGAL.orgNumber && ` (org. no. ${LEGAL.orgNumber})`}, {LEGAL.city}, {LEGAL.country}.
          </p>

          <section aria-label="In short" className="mt-10 rounded-3xl bg-white p-6 shadow-[0_1px_2px_rgba(45,10,36,0.05)] ring-1 ring-petal sm:p-8">
            <h2 className="text-lg font-semibold">In short</h2>
            <ul className="mt-3 space-y-2 text-[17px] leading-relaxed">
              {summary.map((line) => (
                <li key={line} className="flex gap-3">
                  <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-rose" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>

          {sections.map((s) => (
            <section key={s.id} id={s.id} className="mt-12 scroll-mt-8">
              <h2 className="text-2xl font-semibold tracking-tight">{s.title}</h2>
              <div className="legal-prose mt-4">{s.body}</div>
            </section>
          ))}

          <p className="mt-16 border-t border-petal pt-6 text-plum/60">
            Questions? Write to <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.
          </p>
        </article>
      </main>
    </div>
  );
}
