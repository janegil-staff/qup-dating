// apps/web/src/components/admin/bits.jsx
/* eslint-disable @next/next/no-img-element */
import { REASONS } from "./labels";

export function ReasonChip({ reason }) {
  const r = REASONS[reason] ?? REASONS.other;
  return <span className={`inline-flex shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${r.tone}`}>{r.label}</span>;
}

export function Face({ person, className = "size-10 rounded-xl" }) {
  if (person?.photo) return <img src={person.photo} alt="" className={`${className} shrink-0 object-cover`} />;
  return (
    <div className={`${className} flex shrink-0 items-center justify-center bg-slate-200 font-semibold text-slate-500`} aria-hidden>
      {person?.deleted ? "–" : (person?.name?.[0]?.toUpperCase() ?? "?")}
    </div>
  );
}

export function PersonName({ person }) {
  if (!person || person.deleted) return <span className="italic text-slate-400">Deleted account</span>;
  return <>{person.name}</>;
}

export function Card({ title, aside, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white ${className}`}>
      {title && (
        <header className="flex items-baseline justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {aside && <span className="text-xs text-slate-500">{aside}</span>}
        </header>
      )}
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}
