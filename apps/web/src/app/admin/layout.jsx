// apps/web/src/app/admin/layout.jsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

// Admin area: only for accounts made admin with `npm run admin -- email` in apps/api. English only.
export default function AdminLayout({ children }) {
  const router = useRouter();
  const [me, setMe] = useState(null);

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
          <Link href="/discover" className="font-extrabold text-brand-600">
            ♥ Qup
          </Link>
          <span className="text-sm font-semibold text-slate-900">Moderation</span>
          <span className="ms-auto hidden text-sm text-slate-500 sm:inline">{me?.name}</span>
          <Link href="/discover" className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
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
        children
      )}
    </div>
  );
}
