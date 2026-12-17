// apps/web/src/app/(app)/layout.jsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { LanguageSelect } from "@/components/LanguageSelect";
import { MeContext } from "@/lib/me";
import { ThemeProvider } from "@/lib/theme";
import { RealtimeProvider, useRealtimeContext } from "@/lib/realtime";

// Signed-in area: loads the user once, sends visitors without a session to /sign-in, and new accounts that
// haven't confirmed their email to /confirm-email
export default function AppLayout({ children }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState(null);

  useEffect(() => {
    api
      .me()
      .then(({ user }) => (user.emailVerified === false ? router.replace("/confirm-email") : setMe(user)))
      .catch(() => router.replace("/sign-in"));
  }, [router]);

  const signOut = useCallback(async () => {
    await api.logout().catch(() => {});
    router.replace("/");
  }, [router]);

  if (!me)
    return (
      <ThemeProvider className="flex items-center justify-center text-muted">
        <span>…</span>
      </ThemeProvider>
    );

  const tabs = [
    { href: "/discover", label: t("nav.discover"), also: "/picks" },
    { href: "/likes", label: t("nav.likes"), badge: true },
    { href: "/matches", label: t("nav.matches") },
    { href: "/profile", label: t("nav.profile") },
    ...(me.isAdmin ? [{ href: "/admin", label: "Admin" }] : []), // the admin page is English only
  ];

  return (
    <ThemeProvider>
    <MeContext.Provider value={{ me, setMe }}>
      <RealtimeProvider me={me}>
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-3 sm:gap-4 sm:px-4">
          <Link href="/discover" className="shrink-0 whitespace-nowrap font-extrabold text-brand-600">
            ♥ Qup
          </Link>
          <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${
                  pathname.startsWith(tab.href) || (tab.also && pathname.startsWith(tab.also)) ? "bg-brand-600 text-white" : "text-ink-soft hover:bg-tint"
                }`}
              >
                {tab.label}
                {tab.badge && <LikesBadge active={pathname.startsWith(tab.href)} />}
              </Link>
            ))}
          </nav>
          {/* On phones the language is changed on the profile page */}
          <div className="hidden sm:block">
            <LanguageSelect signedIn />
          </div>
          <button onClick={signOut} className="shrink-0 whitespace-nowrap text-sm text-muted hover:text-ink">
            {t("auth.signOut")}
          </button>
        </div>
      </header>
        {/* Discover gets the whole width for its dark stage; other pages a readable column */}
        <main className={pathname.startsWith("/discover") ? "" : "mx-auto max-w-3xl px-4 py-6"}>{children}</main>
      </RealtimeProvider>
    </MeContext.Provider>
    </ThemeProvider>
  );
}

/** How many people liked you and are waiting for an answer. */
function LikesBadge({ active }) {
  const likes = useRealtimeContext()?.likes ?? 0;
  if (!likes) return null;
  return (
    <span className={`min-w-5 rounded-full px-1.5 text-center text-xs font-bold tabular-nums ${active ? "bg-surface text-brand-600" : "bg-brand-600 text-white"}`}>
      {likes > 99 ? "99+" : likes}
    </span>
  );
}
