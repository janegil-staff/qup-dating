// apps/web/src/app/layout.jsx
import "@fontsource-variable/outfit";
import "@fontsource-variable/dancing-script";
import "./globals.css";
import Script from "next/script";
import { MESSAGES } from "@qup-dating/shared/messages";
import { createT } from "@qup-dating/shared/i18n";
import { I18nProvider } from "@/lib/i18n-client";
import { getLocale } from "@/lib/locale";

export async function generateMetadata() {
  const { locale } = await getLocale();
  return { title: "Qup Dating", description: createT(MESSAGES[locale])("app.tagline") };
}

export default async function RootLayout({ children }) {
  const { locale, dir } = await getLocale();
  return (
    <html lang={locale} dir={dir}>
      <body className="min-h-dvh">
        <I18nProvider locale={locale} dir={dir} messages={MESSAGES[locale]}>
          {children}
        </I18nProvider>
        {/* Visit counts for admin.qupda.com: no cookies, no IP addresses stored, IDs in paths left out */}
        <Script src="https://admin.qupda.com/t.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
