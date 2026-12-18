// apps/web/src/components/matches/MatchBits.jsx
// Small pieces shared by Matches and Messages.
import Link from "next/link";

export function OnlineDot({ className = "" }) {
  return <span className={`absolute block rounded-full bg-emerald-500 ring-2 ring-surface ${className}`} />;
}

/** An empty list: what's (not) here, and where to go instead. */
export function EmptyState({ icon, text, href, action }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl bg-surface p-10 text-center shadow-sm ring-1 ring-line">
      <span className="flex size-16 items-center justify-center rounded-full bg-tint text-3xl" aria-hidden="true">
        {icon}
      </span>
      <p className="max-w-xs text-muted">{text}</p>
      {href && (
        <Link href={href} className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          {action}
        </Link>
      )}
    </div>
  );
}
