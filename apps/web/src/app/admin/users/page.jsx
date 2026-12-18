// apps/web/src/app/admin/users/page.jsx
// Admin → Users: everyone with an account, newest first. Search by name or email, filter, open someone to ban,
// unban, make admin or delete them. English only, like all of admin.
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Face } from "@/components/admin/bits";
import { GENDERS, ago, day, plural } from "@/components/admin/labels";
import { UserBadges } from "@/components/admin/UserBadges";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "admins", label: "Admins" },
  { id: "banned", label: "Banned" },
  { id: "verified", label: "Verified" },
  { id: "unconfirmed", label: "Email not confirmed" },
  { id: "test", label: "Test profiles" },
];

function UsersPage() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const filter = params.get("filter") ?? "all";
  const page = Number(params.get("page") ?? 1);
  const [text, setText] = useState(q);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  // The address holds the search, so Back from a person returns to the same list
  const go = (next) => {
    const merged = { q, filter, page: 1, ...next };
    const search = new URLSearchParams();
    if (merged.q) search.set("q", merged.q);
    if (merged.filter !== "all") search.set("filter", merged.filter);
    if (merged.page > 1) search.set("page", String(merged.page));
    router.replace(`/admin/users${search.size ? `?${search}` : ""}`);
  };

  useEffect(() => {
    let live = true;
    setError(false);
    api
      .adminUsers({ q, filter, page })
      .then((d) => live && setData(d))
      .catch(() => live && setError(true));
    return () => {
      live = false;
    };
  }, [q, filter, page]);

  // Search as you type, a moment after the last key
  useEffect(() => {
    if (text === q) return;
    const t = setTimeout(() => go({ q: text.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-5">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h1 className="text-xl font-bold tracking-tight">Users</h1>
        {data && <p className="text-sm text-slate-600">{plural(data.total, "account")}</p>}
      </div>

      <div className="space-y-3">
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search by name or email"
          aria-label="Search by name or email"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[15px] outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => go({ filter: f.id })}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === f.id ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">The list couldn&apos;t be loaded. Try again.</p>}
      {!data && !error && <p className="py-20 text-center text-slate-400">Loading…</p>}

      {data && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {data.users.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-slate-500">{q ? `Nobody matches “${q}”.` : "Nobody here."}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.users.map((u) => (
                <li key={u.id}>
                  <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:px-5">
                    <Face person={u} className="size-11 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold text-slate-900">{u.name}</span>
                        {u.age && <span className="text-sm text-slate-500">{[u.age, GENDERS[u.gender]].filter(Boolean).join(", ")}</span>}
                        <UserBadges user={u} />
                      </div>
                      <p className="truncate text-sm text-slate-500">{u.email}</p>
                    </div>
                    <div className="hidden shrink-0 text-end text-xs text-slate-500 sm:block">
                      <p>Joined {day(u.joinedAt)}</p>
                      <p>Active {ago(u.lastActiveAt)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {data && data.pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pages">
          <button type="button" disabled={data.page <= 1} onClick={() => go({ page: data.page - 1 })} className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-white disabled:text-slate-300 disabled:hover:bg-transparent">
            ‹ Newer
          </button>
          <span className="text-slate-500">
            Page {data.page} of {data.pages}
          </span>
          <button type="button" disabled={data.page >= data.pages} onClick={() => go({ page: data.page + 1 })} className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-white disabled:text-slate-300 disabled:hover:bg-transparent">
            Older ›
          </button>
        </nav>
      )}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="py-20 text-center text-slate-400">Loading…</p>}>
      <UsersPage />
    </Suspense>
  );
}
