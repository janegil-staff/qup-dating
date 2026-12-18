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

  // The five places, in the top bar on wider screens and in a bottom tab bar on phones (like the app)
  const inChat = /^\/matches\/[^/]+/.test(pathname);
  const tabs = [
    { href: "/discover", label: t("nav.discover"), icon: "discover", active: pathname.startsWith("/discover") || pathname.startsWith("/picks") },
    { href: "/likes", label: t("nav.likes"), icon: "likes", badge: "likes", active: pathname.startsWith("/likes") },
    { href: "/matches", label: t("nav.matches"), icon: "matches", active: pathname === "/matches" },
    { href: "/messages", label: t("nav.messages"), icon: "messages", badge: "unread", active: pathname.startsWith("/messages") || inChat },
    { href: "/profile", label: t("nav.profile"), icon: "profile", active: pathname.startsWith("/profile") },
  ];
  const settingsActive = pathname.startsWith("/settings");

  return (
    <ThemeProvider>
    <MeContext.Provider value={{ me, setMe }}>
      <RealtimeProvider me={me}>
      <CallProvider>
      <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3 lg:gap-4">
          <Link href="/discover" className="shrink-0 whitespace-nowrap text-lg font-extrabold text-brand-600" aria-label="Qup Dating">
            ♥ Qup
          </Link>
          <nav aria-label="Qup Dating" className="hidden min-w-0 flex-1 justify-center gap-1 md:flex">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${tab.active ? "bg-brand-600 text-white" : "text-ink-soft hover:bg-tint"}`}
              >
                <NavIcon name={tab.icon} filled={tab.active} className="size-4.5" />
                {tab.label}
                {tab.badge && <CountBadge kind={tab.badge} active={tab.active} />}
              </Link>
            ))}
          </nav>
          <span className="ms-auto flex shrink-0 items-center gap-1 md:ms-0">
            {me.isAdmin && (
              <Link href="/admin" className="rounded-full px-3 py-1.5 text-sm font-medium text-ink-soft hover:bg-tint">
                Admin
              </Link>
            )}
            <Link
              href="/settings"
              aria-label={t("settings.title")}
              aria-current={settingsActive ? "page" : undefined}
              className={`flex items-center gap-1.5 rounded-full p-2 text-sm font-medium lg:px-3 lg:py-1.5 ${settingsActive ? "bg-brand-600 text-white" : "text-ink-soft hover:bg-tint"}`}
            >
              <GearIcon className="size-5 lg:size-4.5" />
              <span className="hidden lg:inline">{t("settings.title")}</span>
            </Link>
            {/* On phones, signing out is at the bottom of the settings page */}
            <button onClick={signOut} className="hidden whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink lg:block">
              {t("auth.signOut")}
            </button>
          </span>
        </div>
      </header>
        {/* Discover gets the whole width for its dark stage; other pages a readable column. On phones, room for the tab bar. */}
        <main
          className={`${pathname.startsWith("/discover") ? "" : "mx-auto max-w-3xl px-4 py-6"} ${
            inChat ? "" : "pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6"
          } ${pathname.startsWith("/discover") ? "md:pb-0" : ""}`}
        >
          {children}
        </main>
        {/* Phones: tab bar at the bottom, out of the way inside a chat */}
        {!inChat && (
          <nav
            aria-label="Qup Dating"
            className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
          >
            <ul className="mx-auto grid max-w-md grid-cols-5">
              {tabs.map((tab) => (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    aria-current={tab.active ? "page" : undefined}
                    className={`relative flex flex-col items-center gap-0.5 pb-2 pt-2.5 text-[11px] font-medium ${tab.active ? "text-brand-600" : "text-muted"}`}
                  >
                    <span className="relative">
                      <NavIcon name={tab.icon} filled={tab.active} className="size-6.5" />
                      {tab.badge && (
                        <span className="absolute -end-3 -top-1.5">
                          <CountBadge kind={tab.badge} />
                        </span>
                      )}
                    </span>
                    <span className="max-w-full truncate px-0.5">{tab.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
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
    <span className={`block min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-bold tabular-nums ring-2 ring-surface ${active ? "bg-white text-brand-600 ring-0" : "bg-brand-600 text-white"}`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

// Line icons for the tabs (filled when the tab is open), like the app's
const NAV_ICONS = {
  discover: "M12 20.5s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.2-7.5 10.2Z",
  likes: "m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z",
  matches: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0Zm13.5-9a3 3 0 1 0 0-6M17 14.2a5.5 5.5 0 0 1 4 5.8h-3.5",
  messages: "M4 5.5h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-9l-4.5 3.5V17H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.5 8.5a7.5 7.5 0 0 1 15 0Z",
};

function NavIcon({ name, filled, className }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={NAV_ICONS[name]} />
    </svg>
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
