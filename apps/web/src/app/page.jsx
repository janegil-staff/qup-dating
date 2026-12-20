// apps/web/src/app/page.jsx
// Landing page. Follows the light/dark theme (dark by default), like the app.
import Image from "next/image";
import Link from "next/link";
import { MESSAGES } from "@qup-dating/shared/messages";
import { createT } from "@qup-dating/shared/i18n";
import { getLocale } from "@/lib/locale";
import { LanguageSelect } from "@/components/LanguageSelect";
import { GlobeIcon, HeartLogo, HeartOutline, PinIcon, ShieldIcon, Wave } from "@/components/landing/Icons";
import { ThemeProvider } from "@/lib/theme";
import { StoreBadges } from "@/components/landing/StoreBadges";

const Arrow = () => (
  <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
    →
  </span>
);

function Wordmark({ className = "" }) {
  return (
    <span className={`font-bold tracking-tight ${className}`} dir="ltr">
      <span className="text-ink">Qup</span> <span className="text-rose">Dating</span>
    </span>
  );
}

export default async function Home() {
  const { locale } = await getLocale();
  const t = createT(MESSAGES[locale]);

  const features = [
    { Icon: GlobeIcon, title: t("landing.languageTitle"), text: t("landing.languageText") },
    { Icon: PinIcon, title: t("landing.nearTitle"), text: t("landing.nearText") },
    { Icon: ShieldIcon, title: t("landing.safeTitle"), text: t("landing.safeText") },
  ];

  return (
    <ThemeProvider className="overflow-x-hidden font-sans">
      {/* Header, floating over the photo */}
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:px-8">
          <Link href="/" className="me-auto flex items-center gap-2 text-2xl" aria-label="Qup Dating">
            <HeartLogo className="h-9 w-10" />
            <Wordmark className="hidden sm:inline" />
          </Link>
          <LanguageSelect />
          <Link href="/sign-in" className="rounded-full bg-rose px-5 py-2 text-sm font-semibold text-white shadow-md hover:bg-rose-dark">
            {t("auth.signIn")}
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="relative h-[26rem] sm:h-[32rem] lg:absolute lg:inset-y-0 lg:end-0 lg:h-auto lg:w-[62%]">
          <Image src="/landing/hero.jpg" alt="" fill priority sizes="(min-width: 1024px) 62vw, 100vw" className="object-cover object-[60%_30%]" />
          {/* Fade the photo into the page: downwards on phones, sideways on wide screens */}
          <div className="absolute inset-0 bg-linear-to-b from-canvas/45 via-transparent via-45% to-canvas lg:hidden" />
          <div className="absolute inset-0 hidden bg-linear-to-r from-canvas from-0% via-canvas/25 via-30% to-transparent to-55% lg:block rtl:bg-linear-to-l" />
        </div>

        <div className="relative mx-auto max-w-7xl px-5 pb-14 sm:px-8 lg:flex lg:min-h-[42rem] lg:items-center lg:pb-28 lg:pt-28">
          <div className="-mt-20 max-w-xl lg:mt-0">
            <div className="flex items-center gap-3">
              <HeartLogo className="h-14 w-16 sm:h-16 sm:w-[4.5rem]" />
              <Wordmark className="text-5xl sm:text-6xl" />
            </div>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight text-balance sm:text-5xl [word-break:auto-phrase]">
              {t("landing.slogan")}
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft text-pretty [word-break:auto-phrase]">{t("landing.subtitle")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/sign-up"
                className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-[#ff3d78] to-rose px-8 py-4 text-lg font-semibold text-white shadow-[0_12px_30px_-10px_rgba(236,28,92,0.7)] hover:to-rose-dark"
              >
                {t("auth.signUp")} <Arrow />
              </Link>
              <Link href="/sign-in" className="rounded-full px-5 py-4 font-semibold text-ink hover:text-rose">
                {t("auth.signIn")}
              </Link>
            </div>
            <StoreBadges t={t} className="mt-6" />
          </div>
        </div>

        <Wave className="absolute inset-x-0 bottom-0 z-10 text-canvas" />
      </section>

      {/* Features */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-12 pt-6 sm:px-8 sm:pt-12">
        <div className="grid gap-10 md:grid-cols-3 md:gap-0">
          {features.map(({ Icon, title, text }, i) => (
            <div key={title} className={`text-center md:px-8 ${i > 0 ? "md:border-s md:border-rose/25" : ""}`}>
              <Icon className="mx-auto size-12 text-rose" />
              <h2 className="mt-4 text-xl font-semibold">{title}</h2>
              <p className="mx-auto mt-2 max-w-xs leading-relaxed text-ink-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* About + photo fan */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-10 sm:px-8 lg:grid-cols-2">
        <div>
          <h2 className="text-4xl font-semibold leading-tight tracking-tight text-balance sm:text-5xl [word-break:auto-phrase]">
            {t("landing.aboutTitle")}
          </h2>
          <svg viewBox="0 0 120 12" className="mt-3 h-3 w-28 text-rose" aria-hidden="true">
            <path d="M2 9 C 40 2, 80 2, 118 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft text-pretty [word-break:auto-phrase]">{t("landing.aboutText")}</p>
          <Link
            href="/sign-up"
            className="mt-8 inline-flex items-center gap-2 rounded-full border-2 border-rose px-7 py-3 font-semibold text-rose hover:bg-rose hover:text-white"
          >
            {t("auth.signUp")} <Arrow />
          </Link>
        </div>

        <div className="relative mx-auto flex h-80 w-full max-w-md items-center justify-center sm:h-96" dir="ltr" aria-hidden="true">
          <PhotoCard src="/landing/profile-2.jpg" className="absolute start-0 top-10 w-[36%] -rotate-8" />
          <PhotoCard src="/landing/profile-3.jpg" className="absolute end-0 top-10 w-[36%] rotate-8" />
          <PhotoCard src="/landing/profile-1.jpg" className="relative z-10 w-[46%]">
            <span className="absolute -bottom-6 left-1/2 flex size-12 -translate-x-1/2 items-center justify-center rounded-full bg-rose text-2xl text-white shadow-lg ring-4 ring-canvas">
              ♥
            </span>
          </PhotoCard>
          <HeartOutline className="absolute -top-2 left-4 size-8 -rotate-12 text-rose" />
          <HeartOutline className="absolute right-2 -top-6 size-10 rotate-12 text-rose" />
        </div>
      </section>

      {/* Closing band */}
      <section className="relative bg-linear-to-br from-plum via-[#5a0f3c] to-rose-dark text-white">
        <Wave flip className="absolute inset-x-0 top-0 text-canvas" />
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-5 pb-16 pt-24 text-center sm:px-8 md:flex-row md:justify-between md:text-start">
          <div className="flex items-center gap-4">
            <HeartLogo className="h-12 w-14 shrink-0" />
            <p className="font-script text-5xl font-semibold sm:text-6xl">{t("landing.ctaTitle")}</p>
          </div>
          <div className="flex flex-col items-center gap-5 md:items-end">
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-2 rounded-full border-2 border-white/80 px-8 py-4 text-lg font-semibold hover:bg-white hover:text-rose"
            >
              {t("auth.signUp")} <Arrow />
            </Link>
            <StoreBadges t={t} tone="light" className="justify-center md:justify-end" />
          </div>
        </div>
        <p className="flex flex-wrap justify-center gap-x-5 gap-y-1 pb-8 text-sm text-white/60">
          <span>© {new Date().getFullYear()} Qup DA, Oslo</span>
          <Link href="/terms" className="hover:text-white">
            {t("legal.terms")}
          </Link>
          <Link href="/privacy" className="hover:text-white">
            {t("legal.privacy")}
          </Link>
          <Link href="/delete-account" className="hover:text-white">
            {t("account.delete")}
          </Link>
          <Link href="/child-safety" className="hover:text-white">
            Child safety
          </Link>
        </p>
      </section>
    </ThemeProvider>
  );
}

function PhotoCard({ src, className = "", children }) {
  return (
    <div className={`rounded-3xl bg-surface p-1.5 shadow-[0_20px_40px_-15px_rgba(45,10,36,0.45)] ${className}`}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-[1.25rem]">
        <Image src={src} alt="" fill sizes="(min-width: 1024px) 220px, 45vw" className="object-cover" />
      </div>
      {children}
    </div>
  );
}
