// apps/web/src/app/admin/layout.jsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CountsContext } from "@/components/admin/counts";
import { api } from "@/lib/api";

// Admin area: only for accounts made admin with `npm run admin -- email` in apps/api. English only.
export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState(null);
  const [counts, setCounts] = useState(null);
  const refreshCounts = useCallback(() => {
    api
      .adminSummary()
      .then(setCounts)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (me?.isAdmin) refreshCounts();
  }, [me?.isAdmin, pathname, refreshCounts]);
  const tabs = [
    { href: "/admin", label: "Reports", count: counts?.open },
    { href: "/admin/users", label: "Users", count: null },
    { href: "/admin/verifications", label: "Verifications", count: counts?.verifications },
    { href: "/admin/photos", label: "Photos", count: counts?.photos },
    { href: "/admin/test-data", label: "Test data", count: null },
  ];

  useEffect(() => {
    api
      .me()
      .then(({ user }) => setMe(user))
      .catch(() => router.replace("/sign-in"));
  }, [router]);

  return (
    <div lang="en" dir="ltr" className="min-h-dvh bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Link href="/discover" className="shrink-0 whitespace-nowrap font-extrabold text-brand-600">
            ♥ Qup
          </Link>
          <nav className="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1" aria-label="Moderation">
            {tabs.map((tab) => {
              const active = tab.href === "/admin" ? pathname === "/admin" : pathname.startsWith(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}
                >
                  {tab.label}
                  {tab.count > 0 && (
                    <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? "bg-white/20" : "bg-slate-200 text-slate-700"}`}>{tab.count}</span>
                  )}
                </Link>
              );
            })}
          </nav>
          <span className="ms-auto hidden text-sm text-slate-500 sm:inline">{me?.name}</span>
          <Link href="/discover" className="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
            Back to the app
          </Link>
        </div>
      </header>
      {!me ? (
        <p className="py-20 text-center text-slate-400">…</p>
      ) : !me.isAdmin ? (
        <div className="mx-auto max-w-md px-4 py-20 text-center">
          <h1 className="text-xl font-bold">This page is for admins</h1>
          <p className="mt-2 text-slate-600">
            Ask an admin to give your account access, or run <code className="rounded bg-slate-200 px-1">npm run admin -- {me.email}</code> in
            apps/api.
          </p>
        </div>
      ) : (
        <CountsContext.Provider value={refreshCounts}>{children}</CountsContext.Provider>
      )}
    </div>
  );
}
