// apps/web/src/components/settings/ui.jsx
// Building blocks for the settings page: a card, a toggle chip and a switch row.
"use client";

import { useId } from "react";

export function Card({ title, hint, children, id }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-3xl bg-surface p-6 shadow-sm ring-1 ring-line">
      {title && <h2 className="text-lg font-semibold text-ink">{title}</h2>}
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export function Chip({ active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${
        active ? "bg-brand-600 text-white ring-brand-600" : "bg-surface text-ink ring-line hover:bg-surface-2 disabled:opacity-40 disabled:hover:bg-surface"
      }`}
    >
      {children}
    </button>
  );
}

/** A labelled on/off switch with an optional line of explanation. */
export function SwitchRow({ label, hint, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="flex items-center gap-4 py-3.5">
      <div className="min-w-0 flex-1">
        <p id={`${id}-label`} className="font-medium text-ink">
          {label}
        </p>
        {hint && (
          <p id={`${id}-hint`} className="text-sm text-muted">
            {hint}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-rose" : "bg-line"} disabled:opacity-60`}
      >
        <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${checked ? "start-6" : "start-1"}`} />
      </button>
    </div>
  );
}
