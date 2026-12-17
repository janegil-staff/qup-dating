// apps/web/src/components/admin/ReportQueue.jsx
"use client";

import { Face, PersonName, ReasonChip } from "./bits";
import { OUTCOMES, TABS, ago, plural } from "./labels";

/** Tabs + the list of reports. Open reports are a queue: oldest first. */
export function ReportQueue({ status, counts, data, selectedId, onStatus, onSelect }) {
  return (
    <div className="flex min-h-0 flex-col">
      <div role="tablist" aria-label="Report status" className="flex gap-1 rounded-xl bg-slate-200/70 p-1">
        {TABS.map((tab) => {
          const active = tab.status === status;
          return (
            <button
              key={tab.status}
              role="tab"
              aria-selected={active}
              onClick={() => onStatus(tab.status)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                active ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
              {tab.status === "open" && counts?.open > 0 && (
                <span className="rounded-full bg-brand-600 px-1.5 text-xs font-semibold tabular-nums text-white">{counts.open}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
        {!data && <p className="px-2 py-8 text-center text-sm text-slate-400">Loading…</p>}
        {data && data.reports.length === 0 && (
          <p className="px-4 py-12 text-center text-sm text-slate-500">
            {status === "open" ? "No open reports. New reports from the app show up here." : "Nothing here yet."}
          </p>
        )}
        {data?.reports.length > 0 && (
          <ul className="space-y-1.5">
            {data.reports.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => onSelect(r.id)}
                  aria-current={r.id === selectedId ? "true" : undefined}
                  className={`flex w-full gap-3 rounded-xl border p-3 text-left transition-colors ${
                    r.id === selectedId ? "border-brand-500 bg-white shadow-sm" : "border-transparent hover:border-slate-200 hover:bg-white"
                  }`}
                >
                  <Face person={r.about} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold text-slate-900">
                        <PersonName person={r.about} />
                      </span>
                      {r.about.banned && <span className="rounded bg-slate-900 px-1.5 text-[11px] font-semibold text-white">Banned</span>}
                      <span className="ms-auto shrink-0 text-xs text-slate-400">{ago(r.createdAt)}</span>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      <ReasonChip reason={r.reason} />
                      {status === "open" && r.openAboutCount > 1 && (
                        <span className="text-xs font-semibold text-red-700">{plural(r.openAboutCount, "open report")}</span>
                      )}
                      {status !== "open" && r.action && <span className="truncate text-xs text-slate-500">{OUTCOMES[r.action]}</span>}
                    </span>
                    {r.details && <span className="mt-1 line-clamp-1 text-sm text-slate-600">{r.details}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {data && data.total > data.reports.length && (
          <p className="px-2 py-3 text-center text-xs text-slate-400">
            Showing the first {data.reports.length} of {data.total}.
          </p>
        )}
      </div>
    </div>
  );
}
