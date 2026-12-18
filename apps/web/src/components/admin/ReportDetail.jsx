// apps/web/src/components/admin/ReportDetail.jsx
"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useState } from "react";
import { Card, Face, PersonName, ReasonChip } from "./bits";
import { GENDERS, OUTCOMES, REASONS, ago, day, plural, when } from "./labels";

/** One report: the reported person, the report, their chat, earlier reports, and the decision. */
export function ReportDetail({ detail, busy, error, onResolve, onUnban, onBack }) {
  const { report, person, reporter, history, conversation } = detail;
  const openAboutThem = 1 + history.filter((h) => h.status === "open").length;

  return (
    <div className="space-y-4">
      {onBack && (
        <button onClick={onBack} className="text-sm font-medium text-slate-600 hover:text-slate-900 lg:hidden">
          ‹ All reports
        </button>
      )}

      <PersonCard person={person} report={report} openAboutThem={openAboutThem} busy={busy} onUnban={onUnban} />

      <Card title="Report" aside={when(report.createdAt)}>
        <div className="flex flex-wrap items-center gap-2">
          <ReasonChip reason={report.reason} />
          <span className="text-sm text-slate-500">{ago(report.createdAt)}</span>
        </div>
        {report.details ? (
          <blockquote className="mt-3 whitespace-pre-wrap border-s-4 border-slate-200 ps-4 text-[15px] leading-relaxed text-slate-800">
            {report.details}
          </blockquote>
        ) : (
          <p className="mt-3 text-sm text-slate-500">The reporter didn&apos;t write anything.</p>
        )}
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <Face person={reporter} className="size-9 rounded-lg" />
          <div className="min-w-0 text-sm">
            <p className="font-medium text-slate-900">
              Reported by <PersonName person={reporter} />
            </p>
            {!reporter.deleted && (
              <p className="truncate text-slate-500">
                {reporter.email}, has made {plural(reporter.reportsMade, "report")} in total
              </p>
            )}
          </div>
        </div>
      </Card>

      <Conversation conversation={conversation} person={person} reporter={reporter} />

      {history.length > 0 && (
        <Card title={`Other reports about ${person?.name ?? "this account"}`} aside={plural(history.length, "report")}>
          <ul className="divide-y divide-slate-100">
            {history.map((h) => (
              <li key={h.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <ReasonChip reason={h.reason} />
                  <span className="text-slate-500">
                    by <PersonName person={h.from} />, {day(h.createdAt)}
                  </span>
                  <span className={`ms-auto text-xs font-medium ${h.status === "open" ? "text-brand-700" : "text-slate-500"}`}>
                    {h.status === "open" ? "Open" : OUTCOMES[h.action]}
                  </span>
                </div>
                {h.details && <p className="mt-1 text-sm text-slate-700">{h.details}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {report.status === "open" ? (
        <Decision key={report.id} person={person} openAboutThem={openAboutThem} busy={busy} error={error} onResolve={onResolve} />
      ) : (
        <Outcome report={report} />
      )}
    </div>
  );
}

function PersonCard({ person, report, openAboutThem, busy, onUnban }) {
  if (!person) {
    return (
      <Card>
        <p className="text-sm text-slate-600">This account has been deleted. You can still dismiss the report.</p>
      </Card>
    );
  }
  const facts = [
    person.age && `${person.age} years`,
    GENDERS[person.gender],
    person.locale && `speaks ${person.locale}`,
    `joined ${day(person.joinedAt)}`,
    person.lastActiveAt && `active ${ago(person.lastActiveAt)}`,
  ].filter(Boolean);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {person.bannedAt && (
        <div className="flex flex-wrap items-center gap-3 bg-slate-900 px-5 py-3 text-sm text-white">
          <span className="font-semibold">Banned {when(person.bannedAt)}</span>
          {person.banReason && <span className="text-slate-300">for {REASONS[person.banReason]?.label.toLowerCase() ?? person.banReason}</span>}
          <button
            onClick={() => onUnban(person.id)}
            disabled={busy}
            className="ms-auto rounded-lg bg-white/10 px-3 py-1 font-medium hover:bg-white/20 disabled:opacity-50"
          >
            Unban
          </button>
        </div>
      )}

      <div className="flex flex-col gap-5 p-4 sm:flex-row sm:p-5">
        {person.photos.length > 0 ? (
          <div className="flex shrink-0 gap-2 overflow-x-auto sm:w-40 sm:flex-col sm:overflow-visible">
            <a href={person.photos[0]} target="_blank" rel="noreferrer" className="shrink-0" aria-label="Main photo, opens in a new tab">
              <img src={person.photos[0]} alt="" className="h-52 w-40 rounded-xl object-cover" />
            </a>
            {person.photos.length > 1 && (
              <div className="flex gap-2 sm:grid sm:grid-cols-3">
                {person.photos.slice(1).map((src, i) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer" className="shrink-0" aria-label={`Photo ${i + 2}, opens in a new tab`}>
                    <img src={src} alt="" className="h-52 w-40 rounded-xl object-cover sm:h-16 sm:w-full sm:rounded-lg" />
                  </a>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="flex h-52 shrink-0 items-center justify-center rounded-xl bg-slate-50 px-4 text-center text-sm text-slate-500 sm:w-40">No photos</p>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{person.name}</h1>
            <span className="text-sm text-slate-500">{person.email}</span>
            <Link href={`/admin/users/${person.id}`} className="text-sm font-medium text-slate-700 underline hover:text-slate-900">
              Open in Users
            </Link>
          </div>
          <p className="mt-1 text-sm text-slate-600">{facts.join(", ")}</p>
          {person.bio && <p className="mt-3 text-[15px] leading-relaxed text-slate-800">{person.bio}</p>}
          {report.status === "open" && openAboutThem > 1 && (
            <p className="mt-3 text-sm font-semibold text-red-700">{plural(openAboutThem, "open report")} about this person</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Conversation({ conversation, person, reporter }) {
  if (!conversation) {
    return (
      <Card title="Chat">
        <p className="text-sm text-slate-500">They never matched, so there is no chat to read.</p>
      </Card>
    );
  }
  const { messages } = conversation;
  return (
    <Card title="Chat" aside={`Matched ${day(conversation.matchedAt)}${conversation.endedAt ? `, ended ${day(conversation.endedAt)}` : ""}`}>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-red-200 ring-1 ring-red-300" aria-hidden />
          {person?.name ?? "Reported person"}, reported
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-slate-200 ring-1 ring-slate-300" aria-hidden />
          {reporter.deleted ? "Reporter" : reporter.name}, reporter
        </span>
      </div>
      {messages.length === 0 ? (
        <p className="text-sm text-slate-500">They matched but never wrote anything.</p>
      ) : (
        <ol className="max-h-[26rem] space-y-1.5 overflow-y-auto rounded-xl bg-slate-50 p-3">
          {messages.map((m) => {
            const theirs = m.by === "reported";
            return (
              <li key={m.id} className={`flex ${theirs ? "justify-start" : "justify-end"}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${theirs ? "rounded-es-md bg-red-50 text-slate-900 ring-1 ring-red-200" : "rounded-ee-md bg-slate-200 text-slate-800"}`}
                >
                  {m.deleted ? <p className="italic opacity-70">Deleted by the sender</p> : <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                  <p className="mt-0.5 text-[11px] text-slate-500">{when(m.createdAt)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

const CONFIRM = {
  photos: {
    button: "Remove photos",
    title: (name) => `Remove all of ${name}'s photos?`,
    text: "They stay signed in but disappear from Discover until they add new photos. Uploaded photos are deleted for good.",
    style: "bg-amber-600 hover:bg-amber-700",
  },
  ban: {
    button: "Ban account",
    title: (name) => `Ban ${name}?`,
    text: "They are signed out on every device, can't sign in again, disappear from Discover and lose all their matches. You can unban them later.",
    style: "bg-red-700 hover:bg-red-800",
  },
};

function Decision({ person, openAboutThem, busy, error, onResolve }) {
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(null);
  const name = person?.name ?? "this account";
  const closesAll = openAboutThem > 1 ? ` This closes all ${openAboutThem} open reports about them.` : "";

  return (
    <section className="rounded-2xl border border-slate-300 bg-white p-4 shadow-lg shadow-slate-900/5 lg:sticky lg:bottom-4">
      <label htmlFor="admin-note" className="text-sm font-semibold text-slate-900">
        Note <span className="font-normal text-slate-500">(only admins see this)</span>
      </label>
      <textarea
        id="admin-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        rows={2}
        placeholder="Why you decided this, for whoever looks at it next"
        className="mt-1.5 w-full resize-y rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />

      {confirming ? (
        <div className="mt-3 rounded-xl bg-slate-50 p-3" role="alertdialog" aria-labelledby="confirm-title">
          <p id="confirm-title" className="font-semibold text-slate-900">
            {CONFIRM[confirming].title(name)}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {CONFIRM[confirming].text}
            {closesAll}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button onClick={() => setConfirming(null)} disabled={busy} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
              Cancel
            </button>
            <button
              autoFocus
              onClick={() => onResolve(confirming, note)}
              disabled={busy}
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${CONFIRM[confirming].style}`}
            >
              {busy ? "Working…" : CONFIRM[confirming].button}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => onResolve("dismiss", note)}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            {busy ? "Working…" : "Dismiss"}
          </button>
          <span className="me-auto hidden text-xs text-slate-500 sm:inline">No rule broken</span>
          {person && person.photos.length > 0 && (
            <button
              onClick={() => setConfirming("photos")}
              disabled={busy}
              className="rounded-lg border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
            >
              Remove photos
            </button>
          )}
          {person && !person.bannedAt && (
            <button
              onClick={() => setConfirming("ban")}
              disabled={busy}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              Ban account
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

function Outcome({ report }) {
  return (
    <Card title={OUTCOMES[report.action] ?? "Handled"} aside={when(report.handledAt)}>
      <p className="text-sm text-slate-600">
        Handled by {report.handledBy?.name ?? "a former admin"} {ago(report.handledAt)}.
      </p>
      {report.note && <p className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-800">{report.note}</p>}
    </Card>
  );
}
