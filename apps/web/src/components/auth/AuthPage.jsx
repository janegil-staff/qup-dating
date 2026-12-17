// apps/web/src/components/auth/AuthPage.jsx
// Shared layout for /sign-in, /sign-up, /forgot-password and /reset-password: photo with the slogan on one
// side, the form on the other. Follows the light/dark theme (dark by default), like the app. Pass children (and titleKey/textKey) for a form other than sign in / sign up.
import Image from "next/image";
import Link from "next/link";
import { MESSAGES } from "@qup-dating/shared/messages";
import { createT } from "@qup-dating/shared/i18n";
import { getLocale } from "@/lib/locale";
import { AuthForm } from "@/components/AuthForm";
import { LanguageSelect } from "@/components/LanguageSelect";
import { HeartLogo } from "@/components/landing/Icons";
import { ThemeProvider } from "@/lib/theme";

function Wordmark({ light = false, className = "" }) {
  return (
    <span className={`font-bold tracking-tight ${className}`} dir="ltr">
      <span className={light ? "text-white" : "text-ink"}>Qup</span> <span className="text-rose">Dating</span>
    </span>
  );
}

export async function AuthPage({ mode, titleKey, textKey, children }) {
  const { locale } = await getLocale();
  const t = createT(MESSAGES[locale]);
  const signUp = mode === "signUp";

  return (
    <ThemeProvider>
      <main className="min-h-dvh font-sans lg:grid lg:grid-cols-[1.05fr_1fr]">
        {/* Photo: a banner on phones, the left half on wide screens */}
        <aside className="relative h-64 overflow-hidden sm:h-80 lg:sticky lg:top-0 lg:h-dvh">
          {/* fill needs a relative/absolute parent; the aside turns sticky on wide screens */}
          <div className="absolute inset-0">
            <Image src="/landing/hero.jpg" alt="" fill priority sizes="(min-width: 1024px) 52vw, 100vw" className="object-cover object-[60%_30%]" />
          </div>
          <div className="absolute inset-0 bg-linear-to-b from-plum/75 via-plum/5 via-35% to-plum/85" />
          <Link href="/" className="absolute start-6 top-6 flex items-center gap-2 text-2xl sm:start-10 sm:top-8" aria-label="Qup Dating">
            <HeartLogo className="h-9 w-10" />
            <Wordmark light />
          </Link>
          <div className="absolute inset-x-6 bottom-6 sm:inset-x-10 sm:bottom-10">
            <p className="text-3xl font-semibold leading-tight text-white text-balance sm:text-5xl [word-break:auto-phrase]">{t("landing.slogan")}</p>
            <p className="mt-3 hidden max-w-md text-lg leading-relaxed text-white/85 sm:block [word-break:auto-phrase]">{t("landing.subtitle")}</p>
          </div>
        </aside>

        {/* Form */}
        <section className="relative isolate flex min-h-[calc(100dvh-16rem)] flex-col overflow-hidden px-6 py-6 sm:px-10 lg:min-h-dvh">
          <div className="flex justify-end">
            <LanguageSelect />
          </div>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
            <HeartLogo className="mx-auto h-12 w-14" />
            <h1 className="mt-4 text-center text-4xl font-semibold tracking-tight text-balance">{t(titleKey ?? (signUp ? "auth.signUp" : "auth.signIn"))}</h1>
            <p className="mt-2 text-center text-lg text-muted text-pretty [word-break:auto-phrase]">{t(textKey ?? "app.tagline")}</p>
            <div className="mt-9">{children ?? <AuthForm mode={mode} />}</div>
          </div>

          <p className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted">
            <span>© {new Date().getFullYear()} Qup DA, Oslo</span>
            <Link href="/terms" className="hover:text-rose">
              {t("legal.terms")}
            </Link>
            <Link href="/privacy" className="hover:text-rose">
              {t("legal.privacy")}
            </Link>
            <Link href="/delete-account" className="hover:text-rose">
              {t("account.delete")}
            </Link>
          </p>
          {/* soft petal shape in the corner, like the app */}
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -end-40 -z-10 size-96 rounded-full bg-glow/60 blur-2xl" />
        </section>
      </main>
    </ThemeProvider>
  );
}
