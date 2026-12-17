// apps/web/src/app/admin/page.jsx
"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { ReportQueue } from "@/components/admin/ReportQueue";
import { ReportDetail } from "@/components/admin/ReportDetail";
import { OUTCOMES, TABS, plural } from "@/components/admin/labels";
import { useAdminCounts } from "@/components/admin/counts";

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <Reports />
    </Suspense>
  );
}

const STATUSES = TABS.map((t) => t.status);

function Reports() {
  const router = useRouter();
  const params = useSearchParams();
  const refreshCounts = useAdminCounts();
  const status = STATUSES.includes(params.get("status")) ? params.get("status") : "open";
  const selectedId = params.get("r");

  const [summary, setSummary] = useState(null);
  const [list, setList] = useState(null);
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const detailRef = useRef(null);

  const go = useCallback(
    (nextStatus, id) => {
      const q = new URLSearchParams();
      if (nextStatus !== "open") q.set("status", nextStatus);
      if (id) q.set("r", id);
      router.replace(`/admin${q.size ? `?${q}` : ""}`, { scroll: false });
    },
    [router]
  );

  const loadList = useCallback(async () => {
    const [s, l] = await Promise.all([api.adminSummary(), api.adminReports(status)]);
    setSummary(s);
    setList(l);
    return l;
  }, [status]);

  // The list for the current tab; on wide screens the first report opens by itself
  useEffect(() => {
    let live = true;
    setList(null);
    loadList()
      .then((l) => {
        if (live && !selectedId && l.reports[0] && window.matchMedia("(min-width: 1024px)").matches) go(status, l.reports[0].id);
      })
      .catch(() => live && setError("The reports couldn't be loaded. Is the API running?"));
    return () => {
      live = false;
    };
    // selectedId is left out on purpose: picking a report shouldn't reload the list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadList]);

  useEffect(() => {
    let live = true;
    setError(null);
    if (!selectedId) {
      setDetail(null);
      return;
    }
    api
      .adminReport(selectedId)
      .then((d) => {
        if (live) setDetail(d);
      })
      .catch(() => live && setDetail({ missing: true }));
    return () => {
      live = false;
    };
  }, [selectedId]);

  useEffect(() => {
    if (detail && !detail.missing) detailRef.current?.scrollTo({ top: 0 });
  }, [detail?.report?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function resolve(action, note) {
    setBusy(true);
    setError(null);
    const before = list?.reports ?? [];
    try {
      const res = await api.adminResolve(detail.report.id, action, note);
      setDetail(res);
      setNotice(`${OUTCOMES[action]}${res.closed > 1 ? `, ${plural(res.closed, "report")} closed` : ""}.`);
      const next = await loadList();
      refreshCounts();
      // Straight on to the next report in the queue
      if (status === "open") {
        const at = before.findIndex((r) => r.id === detail.report.id);
        const stillOpen = new Set(next.reports.map((r) => r.id));
        const following = before.slice(at + 1).find((r) => stillOpen.has(r.id)) ?? next.reports[0];
        if (following) go(status, following.id);
      }
    } catch (err) {
      if (err.status === 409) {
        setError("Someone else already handled this report.");
        setDetail(await api.adminReport(detail.report.id).catch(() => detail));
        loadList().catch(() => {});
      } else {
        setError("That didn't work. Try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function unban(userId) {
    setBusy(true);
    try {
      const { person } = await api.adminUnban(userId);
      setDetail((d) => ({ ...d, person }));
      setNotice(`${person.name} can sign in again.`);
      loadList().catch(() => {});
    } catch {
      setError("That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-5">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h1 className="text-xl font-bold tracking-tight">Reports</h1>
        {summary && (
          <p className="text-sm text-slate-600">
            <strong className="tabular-nums text-slate-900">{summary.open}</strong> open,{" "}
            <strong className="tabular-nums text-slate-900">{summary.handledThisWeek}</strong> handled in the last 7 days,{" "}
            <strong className="tabular-nums text-slate-900">{summary.banned}</strong> {summary.banned === 1 ? "account" : "accounts"} banned
          </p>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:h-[calc(100dvh-8.5rem)] lg:grid-cols-[22rem_minmax(0,1fr)]">
        <aside className={`min-h-0 ${selectedId ? "hidden lg:flex" : "flex"} flex-col`}>
          <ReportQueue status={status} counts={summary} data={list} selectedId={selectedId} onStatus={(s) => go(s)} onSelect={(id) => go(status, id)} />
        </aside>

        <div ref={detailRef} className={`min-h-0 lg:overflow-y-auto lg:pe-1 ${selectedId ? "" : "hidden lg:block"}`}>
          {!selectedId && (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              {list?.reports.length ? "Pick a report on the left." : "When someone reports a person in the app, it shows up here."}
            </div>
          )}
          {selectedId && !detail && <p className="py-20 text-center text-slate-400">Loading…</p>}
          {detail?.missing && <p className="py-20 text-center text-slate-500">This report doesn&apos;t exist anymore.</p>}
          {detail && !detail.missing && (
            <ReportDetail detail={detail} busy={busy} error={error} onResolve={resolve} onUnban={unban} onBack={() => go(status)} />
          )}
        </div>
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        {notice && <p className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg">{notice}</p>}
      </div>
    </main>
  );
}
