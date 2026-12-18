// apps/web/src/app/(app)/layout.jsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { MeContext } from "@/lib/me";
import { ThemeProvider } from "@/lib/theme";
import { RealtimeProvider, useRealtimeContext } from "@/lib/realtime";
import { CallProvider } from "@/components/call/CallProvider";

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

  // New accounts go through the guided setup first (once)
  const setupPending = me?.onboarded === false && pathname !== "/onboarding";
  useEffect(() => {
    if (setupPending) router.replace("/onboarding");
  }, [setupPending, router]);

  if (!me || setupPending)
    return (
      <ThemeProvider className="flex items-center justify-center text-muted">
        <span>…</span>
      </ThemeProvider>
    );

  // The guided setup gets the whole screen, without the top bar
  if (pathname === "/onboarding")
    return (
      <ThemeProvider>
        <MeContext.Provider value={{ me, setMe }}>{children}</MeContext.Provider>
      </ThemeProvider>
    );

  const tabs = [
    { href: "/discover", label: t("nav.discover"), also: "/picks" },
    { href: "/likes", label: t("nav.likes"), badge: "likes" },
    { href: "/matches", label: t("nav.matches"), badge: "unread" },
    { href: "/profile", label: t("nav.profile") },
    { href: "/settings", label: t("settings.title"), icon: <GearIcon className="size-4.5" />, compact: true }, // just the gear on phones
    ...(me.isAdmin ? [{ href: "/admin", label: "Admin" }] : []), // the admin page is English only
  ];

  return (
    <ThemeProvider>
    <MeContext.Provider value={{ me, setMe }}>
      <RealtimeProvider me={me}>
      <CallProvider>
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-2 px-3 py-3 sm:gap-4 sm:px-4">
          <Link href="/discover" className="shrink-0 whitespace-nowrap font-extrabold text-brand-600" aria-label="Qup Dating">
            ♥<span className="hidden sm:inline"> Qup</span>
          </Link>
          <nav className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto sm:gap-1">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                aria-label={tab.compact ? tab.label : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-medium min-[380px]:px-2.5 sm:px-3 ${
                  pathname.startsWith(tab.href) || (tab.also && pathname.startsWith(tab.also)) ? "bg-brand-600 text-white" : "text-ink-soft hover:bg-tint"
                }`}
              >
                {tab.icon}
                <span className={tab.compact ? "hidden sm:inline" : undefined}>{tab.label}</span>
                {tab.badge && <CountBadge kind={tab.badge} active={pathname.startsWith(tab.href)} />}
              </Link>
            ))}
          </nav>
          {/* On phones, signing out is at the bottom of the settings page */}
          <button onClick={signOut} className="hidden shrink-0 whitespace-nowrap text-sm text-muted hover:text-ink sm:block">
            {t("auth.signOut")}
          </button>
        </div>
      </header>
        {/* Discover gets the whole width for its dark stage; other pages a readable column */}
        <main className={pathname.startsWith("/discover") ? "" : "mx-auto max-w-3xl px-4 py-6"}>{children}</main>
      </CallProvider>
      </RealtimeProvider>
    </MeContext.Provider>
    </ThemeProvider>
  );
}

/** likes: people who liked you and are waiting for an answer. unread: messages you haven't read. */
function CountBadge({ kind, active }) {
  const count = useRealtimeContext()?.[kind] ?? 0;
  if (!count) return null;
  return (
    <span className={`min-w-5 rounded-full px-1.5 text-center text-xs font-bold tabular-nums ${active ? "bg-surface text-brand-600" : "bg-brand-600 text-white"}`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

function GearIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  );
}
