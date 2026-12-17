// apps/web/src/app/page.jsx
import Link from "next/link";
import { MESSAGES } from "@qup-dating/shared/messages";
import { createT } from "@qup-dating/shared/i18n";
import { getLocale } from "@/lib/locale";
import { LanguageSelect } from "@/components/LanguageSelect";

export default async function Home() {
  const { locale } = await getLocale();
  const t = createT(MESSAGES[locale]);

  return (
    <main className="flex min-h-dvh flex-col bg-gradient-to-br from-brand-500 via-brand-600 to-brand-900 text-white">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between p-5">
        <span className="text-xl font-extrabold tracking-tight">♥ Qup Dating</span>
        <LanguageSelect className="text-slate-900" />
      </header>
      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-8 px-5 pb-20">
        <h1 className="max-w-2xl text-5xl font-extrabold leading-tight sm:text-6xl">{t("app.tagline")}</h1>
        <div className="flex flex-wrap gap-3">
          <Link href="/sign-up" className="rounded-full bg-white px-6 py-3 font-semibold text-brand-700 shadow-lg hover:bg-brand-50">
            {t("auth.signUp")}
          </Link>
          <Link href="/sign-in" className="rounded-full border border-white/60 px-6 py-3 font-semibold hover:bg-white/10">
            {t("auth.signIn")}
          </Link>
        </div>
      </section>
    </main>
  );
}
