// apps/web/src/app/(app)/layout.jsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { LanguageSelect } from "@/components/LanguageSelect";
import { MeContext } from "@/lib/me";
import { RealtimeProvider } from "@/lib/realtime";

// Signed-in area: loads the user once, sends visitors without a session to /sign-in
export default function AppLayout({ children }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState(null);

  useEffect(() => {
    api
      .me()
      .then(({ user }) => setMe(user))
      .catch(() => router.replace("/sign-in"));
  }, [router]);

  const signOut = useCallback(async () => {
    await api.logout().catch(() => {});
    router.replace("/");
  }, [router]);

  if (!me) return <div className="flex min-h-dvh items-center justify-center text-slate-400">…</div>;

  const tabs = [
    { href: "/discover", label: t("nav.discover") },
    { href: "/matches", label: t("nav.matches") },
    { href: "/profile", label: t("nav.profile") },
    ...(me.isAdmin ? [{ href: "/admin", label: "Admin" }] : []), // the admin page is English only
  ];

  return (
    <MeContext.Provider value={{ me, setMe }}>
      <header className="sticky top-0 z-10 border-b border-brand-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3">
          <Link href="/discover" className="font-extrabold text-brand-600">
            ♥ Qup
          </Link>
          <nav className="flex flex-1 gap-1">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                  pathname.startsWith(tab.href) ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-brand-50"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
          <LanguageSelect signedIn className="hidden sm:inline-flex" />
          <button onClick={signOut} className="text-sm text-slate-500 hover:text-slate-900">
            {t("auth.signOut")}
          </button>
        </div>
      </header>
      <RealtimeProvider me={me}>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
      </RealtimeProvider>
    </MeContext.Provider>
  );
}
