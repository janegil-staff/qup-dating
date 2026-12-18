// apps/web/src/app/admin/users/[id]/page.jsx
// One person in Admin → Users: who they are, their activity, and what an admin can do: ban or unban, make admin or a
// normal user, delete the account. Not on yourself; another admin must be made a normal user before a ban or deletion.
"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/admin/bits";
import { GENDERS, REASONS, ago, day, when } from "@/components/admin/labels";
import { UserBadges } from "@/components/admin/UserBadges";
import { useAdminCounts } from "@/components/admin/counts";

const languageName = (code) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
};
const SIGN_IN = { email: "Email and password", google: "Google", apple: "Apple" };
const STATS = [
  ["matches", "Matches", (s) => (s.activeMatches ? `${s.activeMatches} still open` : null)],
  ["likesSent", "Likes given"],
  ["likesReceived", "Likes received"],
  ["messagesSent", "Messages sent"],
  ["reportsAbout", "Reports about them", (s) => (s.openReportsAbout ? `${s.openReportsAbout} open` : null)],
  ["reportsMade", "Reports they made"],
  ["blockedBy", "Blocked by"],
];

function Confirm({ text, action, tone = "dark", busy, onConfirm, onCancel, children }) {
  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <p className="text-sm text-slate-700">{text}</p>
      {children}
      <div className="flex gap-2">
        <button
          type="button"
          autoFocus={!children}
          disabled={busy}
          onClick={onConfirm}
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${tone === "red" ? "bg-red-600 hover:bg-red-700" : "bg-slate-900 hover:bg-slate-700"}`}
        >
          {action}
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function UserPage() {
  const { id } = useParams();
  const router = useRouter();
  const refreshCounts = useAdminCounts();
  const [user, setUser] = useState(null);
  const [me, setMe] = useState(null);
  const [missing, setMissing] = useState(false);
  const [asking, setAsking] = useState(null); // "ban" | "unban" | "role" | "delete"
  const [reason, setReason] = useState("harassment");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.me().then(({ user }) => setMe(user)).catch(() => {});
    api
      .adminUser(id)
      .then((d) => setUser(d.user))
      .catch(() => setMissing(true));
  }, [id]);

  async function act(run, done) {
    setBusy(true);
    setError(null);
    try {
      const result = await run();
      setAsking(null);
      setTyped("");
      done?.(result);
      refreshCounts();
    } catch (err) {
      setError(
        err.status === 409
          ? "That isn't possible right now: an admin must be made a normal user first, and a banned account can't become admin."
          : err.status === 400
            ? "You can't do that to your own account."
            : "That didn't work. Try again."
      );
    }
    setBusy(false);
  }

  if (missing) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="text-slate-600">This account doesn&apos;t exist (any more).</p>
        <Link href="/admin/users" className="mt-3 inline-block text-sm font-semibold text-slate-900 underline">
          Back to Users
        </Link>
      </main>
    );
  }
  if (!user) return <p className="py-20 text-center text-slate-400">Loading…</p>;

  const self = me && me.id === user.id;
  const locked = self ? "This is your own account." : user.admin ? "To ban or delete an admin, make them a normal user first." : null;
  const reload = () => api.adminUser(id).then((d) => setUser(d.user));
  const facts = [
    user.age && `${user.age}`,
    GENDERS[user.gender],
    user.place,
    `joined ${day(user.joinedAt)}`,
    `active ${ago(user.lastActiveAt)}`,
  ].filter(Boolean);

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-5">
      <Link href="/admin/users" onClick={(e) => (e.preventDefault(), router.back())} className="text-sm font-medium text-slate-600 hover:text-slate-900">
        ‹ Users
      </Link>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-5 sm:flex-row">
          {user.photos.length ? (
            <div className="flex gap-2 overflow-x-auto sm:w-48 sm:shrink-0 sm:flex-col">
              <a href={user.photos[0]} target="_blank" rel="noreferrer" className="shrink-0" aria-label="Main photo, opens in a new tab">
                <img src={user.photos[0]} alt="" className="h-60 w-44 rounded-xl object-cover sm:w-full" />
              </a>
              {user.photos.length > 1 && (
                <div className="flex gap-2 sm:grid sm:grid-cols-3">
                  {user.photos.slice(1).map((src, i) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer" className="shrink-0" aria-label={`Photo ${i + 2}, opens in a new tab`}>
                      <img src={src} alt="" className="h-60 w-44 rounded-xl object-cover sm:h-14 sm:w-full sm:rounded-lg" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="flex h-40 shrink-0 items-center justify-center rounded-xl bg-slate-50 px-4 text-sm text-slate-500 sm:w-48">No photos</p>
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{user.name}</h1>
              <UserBadges user={user} />
            </div>
            <p className="text-sm text-slate-500">{user.email}</p>
            <p className="text-sm text-slate-600">{facts.join(", ")}</p>
            <p className="text-sm text-slate-600">
              Signs in with {user.signIn.map((s) => SIGN_IN[s]).join(", ") || "nothing yet"}
              {user.locale && `, uses the app in ${languageName(user.locale)}`}
              {user.paused && ", profile paused"}
              {!user.onboarded && ", setup not finished"}
            </p>
            {user.banned && (
              <p className="text-sm font-semibold text-red-700">
                Banned {when(user.bannedAt)}
                {user.banReason && ` for ${REASONS[user.banReason]?.label.toLowerCase() ?? user.banReason}`}
              </p>
            )}
            {user.bio && <p className="pt-1 text-[15px] leading-relaxed text-slate-800">{user.bio}</p>}
          </div>
        </div>
      </section>

      <Card title="Activity">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          {STATS.map(([key, label, extra]) => (
            <div key={key}>
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="text-xl font-bold tabular-nums text-slate-900">{user.stats[key] ?? 0}</dd>
              {extra?.(user.stats) && <dd className="text-xs text-slate-500">{extra(user.stats)}</dd>}
            </div>
          ))}
        </dl>
        {user.stats.openReportsAbout > 0 && (
          <Link href="/admin" className="mt-4 inline-block text-sm font-semibold text-slate-900 underline">
            Handle the open reports
          </Link>
        )}
      </Card>

      <Card title="Actions">
        <div className="space-y-4">
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}
          {locked && <p className="text-sm text-slate-600">{locked}</p>}

          {asking === "ban" && (
            <Confirm
              text={`${user.name} can't sign in any more, disappears from Discover and Likes, and every match ends. They're signed out on every device.`}
              action="Ban"
              tone="red"
              busy={busy}
              onCancel={() => setAsking(null)}
              onConfirm={() => act(() => api.adminBan(user.id, reason), (d) => setUser(d.user))}
            >
              <label className="flex items-center gap-2 text-sm text-slate-700">
                Reason
                <select value={reason} onChange={(e) => setReason(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm">
                  {Object.entries(REASONS).map(([key, r]) => (
                    <option key={key} value={key}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
            </Confirm>
          )}
          {asking === "unban" && (
            <Confirm
              text={`${user.name} can sign in again and shows up in Discover. Matches that ended with the ban stay ended.`}
              action="Unban"
              busy={busy}
              onCancel={() => setAsking(null)}
              onConfirm={() => act(() => api.adminUnban(user.id), reload)}
            />
          )}
          {asking === "role" && (
            <Confirm
              text={
                user.admin
                  ? `${user.name} loses access to the admin pages.`
                  : `${user.name} gets the admin pages: reports with the chats in them, selfies, held photos, and banning and deleting accounts.`
              }
              action={user.admin ? "Make normal user" : "Make admin"}
              busy={busy}
              onCancel={() => setAsking(null)}
              onConfirm={() => act(() => api.adminSetRole(user.id, user.admin ? "user" : "admin"), (d) => setUser(d.user))}
            />
          )}
          {asking === "delete" && (
            <Confirm
              text={`This deletes ${user.name}'s account for good: profile, photos, likes, blocks, and every match with all its messages (also what the other person wrote). Reports about them stay. It can't be undone. Type their name to confirm.`}
              action="Delete account"
              tone="red"
              busy={busy || typed.trim().toLowerCase() !== user.name.trim().toLowerCase()}
              onCancel={() => (setAsking(null), setTyped(""))}
              onConfirm={() => act(() => api.adminDeleteUser(user.id), () => router.replace("/admin/users"))}
            >
              <input
                autoFocus
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={user.name}
                aria-label="Their name"
                className="w-full max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
              />
            </Confirm>
          )}

          {!asking && !self && (
            <div className="flex flex-wrap gap-2">
              {user.banned ? (
                <button type="button" onClick={() => setAsking("unban")} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
                  Unban
                </button>
              ) : (
                <button
                  type="button"
                  disabled={user.admin}
                  onClick={() => setAsking("ban")}
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-300 hover:bg-red-50 disabled:text-slate-400 disabled:ring-slate-200 disabled:hover:bg-transparent"
                >
                  Ban
                </button>
              )}
              <button
                type="button"
                disabled={user.banned && !user.admin}
                onClick={() => setAsking("role")}
                className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 disabled:text-slate-400 disabled:ring-slate-200 disabled:hover:bg-transparent"
              >
                {user.admin ? "Make normal user" : "Make admin"}
              </button>
              <button
                type="button"
                disabled={user.admin}
                onClick={() => setAsking("delete")}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-400"
              >
                Delete account
              </button>
            </div>
          )}
        </div>
      </Card>
    </main>
  );
}
