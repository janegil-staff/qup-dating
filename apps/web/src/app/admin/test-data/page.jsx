// apps/web/src/app/admin/test-data/page.jsx
// Test data: add or remove the seed profiles (the same as `npm run seed` / `npm run seed:clear` in apps/api), on the
// server this website talks to. Adding is only possible while the database has few real accounts: test profiles are
// invented people, and real people would take them for real. Runs in the background; this page follows along.
// English only, like all of admin.
"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/admin/bits";
import { plural } from "@/components/admin/labels";

const STEPS = { photos: "Uploading photos", profiles: "Writing profiles, likes, matches and chats" };

function JobProgress({ job }) {
  const share = job.total ? job.done / job.total : 0;
  const label = job.action === "clear" ? "Removing test profiles and their photos…" : `${STEPS[job.step] ?? "Starting"}${job.step === "photos" ? ` ${job.done} / ${job.total}` : "…"}`;
  return (
    <div role="status" className="space-y-2">
      <p className="text-sm font-medium text-slate-700">{label}</p>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full bg-slate-900 transition-[width] ${job.action === "clear" || !job.step ? "w-1/3 animate-pulse" : ""}`}
          style={job.action === "seed" && job.step ? { width: `${Math.max(4, Math.round((job.step === "profiles" ? 0.95 + share * 0.05 : share * 0.95) * 100))}%` } : undefined}
        />
      </div>
    </div>
  );
}

function JobResult({ job }) {
  if (job.state === "failed") {
    return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">That didn&apos;t work: {job.error}</p>;
  }
  const r = job.result ?? {};
  const text =
    job.action === "seed"
      ? `Added ${plural(r.profiles, "test profile")} (${r.women} women, ${r.men} men, ${r.nonbinary} non-binary), ${plural(r.likes, "like")}, ${plural(r.matches, "match", "matches")} with ${plural(r.messages, "message")}, and the test account ${r.testEmail}.`
      : r.users
        ? `Removed ${plural(r.users, "test user")}, ${plural(r.matches, "match", "matches")}, ${plural(r.messages, "message")}, ${plural(r.likes, "like")} and ${plural(r.photos, "photo")}.`
        : "There were no test profiles to remove.";
  return <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">{text}</p>;
}

export default function TestDataPage() {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(null); // "seed" | "clear"
  const [starting, setStarting] = useState(false);

  const load = useCallback(() => api.adminSeed().then(setState), []);
  useEffect(() => {
    load().catch(() => setError("The test data couldn't be loaded. Is the API running?"));
  }, [load]);

  const running = state?.job?.state === "running";
  // Follow a running job
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => load().catch(() => {}), 1500);
    return () => clearInterval(t);
  }, [running, load]);

  async function run(action) {
    setConfirming(null);
    setStarting(true);
    setError(null);
    try {
      setState(await api.adminSeedRun(action));
    } catch (err) {
      setError(err.status === 409 ? "Something else is running, or adding isn't allowed right now. Reload to see why." : "That didn't work. Try again.");
      load().catch(() => {});
    }
    setStarting(false);
  }

  const blocked = state && !state.canSeed;
  const why = !state
    ? null
    : state.realUsers > state.limit
      ? `Adding is turned off: this database has ${plural(state.realUsers, "real account")}. Test profiles are invented people, so they're only for before launch (at most ${state.limit} real accounts).`
      : !state.cloudinary
        ? "Adding needs Cloudinary (CLOUDINARY_URL on the API): every test profile gets its own photo there."
        : !state.photos
          ? "No photos in apps/api/scripts/seed-photos, so there's nobody to add."
          : null;

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-5">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h1 className="text-xl font-bold tracking-tight">Test data</h1>
        <p className="text-sm text-slate-600">The seed profiles, on the server this website uses</p>
      </div>

      {!state && !error && <p className="py-20 text-center text-slate-400">Loading…</p>}
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

      {state && (
        <Card title="Test profiles" aside={`${plural(state.realUsers, "real account")} in this database`}>
          <div className="space-y-4">
            <div>
              <p className="text-3xl font-bold tabular-nums tracking-tight">{state.profiles}</p>
              <p className="text-sm text-slate-600">
                {state.profiles
                  ? `test profiles, plus the test account ${state.testEmail}`
                  : `test profiles. Adding makes ${plural(state.photos, "profile")}, one per photo, plus the test account ${state.testEmail}.`}
              </p>
            </div>

            {state.profiles > 0 && state.realUsers > 0 && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
                Remove them before launch. Real people see test profiles in Discover and can match and chat with them, and the test account&apos;s
                password is in the code.
              </p>
            )}

            {running ? (
              <JobProgress job={state.job} />
            ) : (
              <>
                {state.job && <JobResult job={state.job} />}

                {confirming ? (
                  <div className="space-y-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                    <p className="text-sm text-slate-700">
                      {confirming === "seed"
                        ? `This removes any old test profiles, then adds ${plural(state.photos, "profile")} with photos, likes, matches and chats, and the test account. Uploading the photos takes a minute or two.`
                        : "This deletes every test profile and everything they took part in: likes, matches and their messages (also messages real accounts wrote to them), blocks, reports, and their photos on Cloudinary. It can't be undone."}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        autoFocus
                        onClick={() => run(confirming)}
                        className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${confirming === "clear" ? "bg-red-600 hover:bg-red-700" : "bg-slate-900 hover:bg-slate-700"}`}
                      >
                        {confirming === "seed" ? (state.profiles ? "Replace test profiles" : "Add test profiles") : "Remove test profiles"}
                      </button>
                      <button type="button" onClick={() => setConfirming(null)} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={blocked || starting}
                      onClick={() => setConfirming("seed")}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {state.profiles ? "Replace test profiles" : "Add test profiles"}
                    </button>
                    <button
                      type="button"
                      disabled={!state.profiles || starting}
                      onClick={() => setConfirming("clear")}
                      className="rounded-lg px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:ring-slate-200 disabled:hover:bg-transparent"
                    >
                      Remove test profiles
                    </button>
                  </div>
                )}
                {why && <p className="text-sm text-slate-600">{why}</p>}
              </>
            )}
          </div>
        </Card>
      )}
    </main>
  );
}
