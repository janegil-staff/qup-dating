// apps/web/src/components/auth/BirthDatePicker.jsx
// Date of birth, like the app: a field that opens three wheels (day, month, year) in the reader's language and
// order, instead of the browser's own date input. Only allowed dates can be picked (18–100 years).
// Keyboard: Tab between the wheels, arrow keys to turn them, Enter for done, Escape to close.
"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { clampBirthDate, dateOrder, formatBirthDate, fromIso, monthNames, startDate, toIso, wheelOptions } from "@qup-dating/shared/dates";
import { useI18n } from "@/lib/i18n-client";
import { CalendarIcon } from "@/components/auth/AuthIcons";

const ITEM = 44; // px per row
const VISIBLE = 5;

export function BirthDatePicker({ value, onChange, label }) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const shown = formatBirthDate(value, locale);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={shown ? `${label}: ${shown}` : label}
        className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 text-start shadow-[0_1px_2px_rgba(45,10,36,0.04)] transition hover:border-rose/50 focus-visible:border-rose focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose/10"
      >
        <CalendarIcon className="size-5 shrink-0 text-muted" />
        <span className={`flex-1 truncate ${shown ? "text-ink" : "text-muted"}`}>{shown || label}</span>
        <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-muted" aria-hidden="true">
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <DateDialog
          label={label}
          value={value}
          onClose={close}
          onDone={(iso) => {
            onChange(iso);
            close();
          }}
        />
      )}
    </>
  );
}

function DateDialog({ label, value, onClose, onDone }) {
  const { t, locale } = useI18n();
  const [sel, setSel] = useState(() => (fromIso(value) ? clampBirthDate(fromIso(value)) : startDate()));
  const { years, months, days } = wheelOptions(sel.y, sel.m);
  const names = useMemo(() => monthNames(locale), [locale]);
  const order = useMemo(() => dateOrder(locale), [locale]);
  const titleId = useId();
  const panel = useRef(null);
  const iso = toIso(sel.y, sel.m, sel.d);

  useEffect(() => {
    panel.current?.querySelector('[role="listbox"]')?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (key) => (v) => setSel((s) => clampBirthDate({ ...s, [key]: v }));
  const wheels = {
    d: <Wheel key="d" label={t("date.day")} items={days} value={sel.d} onChange={set("d")} className="flex-[0.8]" />,
    m: <Wheel key="m" label={t("date.month")} items={months} value={sel.m} onChange={set("m")} format={(m) => names[m - 1]} className="flex-[1.7]" />,
    y: <Wheel key="y" label={t("date.year")} items={years} value={sel.y} onChange={set("y")} className="flex-[1.1]" />,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgb(10_2_8/0.6)] sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onDone(iso))}
        className="sheet-up w-full rounded-t-[28px] bg-surface px-5 pb-6 pt-3 text-ink shadow-2xl ring-1 ring-line sm:max-w-sm sm:rounded-[28px] sm:pt-5"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
        <p id={titleId} className="text-center text-sm font-medium text-muted">
          {label}
        </p>
        <p className="mt-0.5 text-center text-2xl font-bold tracking-tight" aria-live="polite">
          {formatBirthDate(iso, locale)}
        </p>
        <div className="relative mt-4 flex gap-1.5" dir="ltr">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 rounded-2xl bg-tint ring-1 ring-rose/25"
            style={{ top: ITEM * ((VISIBLE - 1) / 2), height: ITEM }}
          />
          {order.map((k) => wheels[k])}
        </div>
        <button
          type="button"
          onClick={() => onDone(iso)}
          className="mt-5 w-full rounded-full bg-linear-to-r from-[#ff4f86] to-rose py-4 text-lg font-semibold text-white shadow-[0_12px_30px_-10px_rgba(236,28,92,0.7)] transition hover:to-rose-dark"
        >
          {t("date.done")}
        </button>
      </div>
    </div>
  );
}

/** One column: scroll, drag, click a row, or use the arrow keys. Rows fade and shrink away from the middle. */
function Wheel({ items, value, onChange, format = String, label, className = "" }) {
  const id = useId();
  const box = useRef(null);
  const settle = useRef(null);
  const [top, setTop] = useState(0);
  const index = Math.max(0, items.indexOf(value));

  const scrollToIndex = useCallback((i, smooth = true) => {
    box.current?.scrollTo({ top: i * ITEM, behavior: smooth ? "smooth" : "instant" });
  }, []);

  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = index * ITEM;
    setTop(index * ITEM);
    // only on open
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Another wheel made this value invalid (31 → 30): follow
  useEffect(() => {
    if (box.current && Math.abs(box.current.scrollTop - index * ITEM) > 1 && !settle.current) scrollToIndex(index);
  }, [index, items.length, scrollToIndex]);

  const pick = (i) => {
    const next = Math.min(Math.max(i, 0), items.length - 1);
    if (items[next] !== value) onChange(items[next]);
    return next;
  };

  const onScroll = () => {
    const y = box.current.scrollTop;
    setTop(y);
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      settle.current = null;
      const i = pick(Math.round(box.current.scrollTop / ITEM));
      if (Math.abs(box.current.scrollTop - i * ITEM) > 1) scrollToIndex(i);
    }, 110);
  };
  useEffect(() => () => clearTimeout(settle.current), []);

  const onKeyDown = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : step != null ? index + step : null;
    if (to == null) return;
    e.preventDefault();
    scrollToIndex(pick(to));
  };

  return (
    <div
      ref={box}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={`${id}-${index}`}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
      className={`relative snap-y snap-mandatory overflow-y-scroll overscroll-contain rounded-2xl outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-rose/60 [&::-webkit-scrollbar]:hidden ${className}`}
      style={{ height: ITEM * VISIBLE, paddingBlock: ITEM * ((VISIBLE - 1) / 2) }}
    >
      {items.map((item, i) => {
        const distance = Math.min(Math.abs(i * ITEM - top) / ITEM, 2.5);
        return (
          <div
            key={item}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === index}
            onClick={() => scrollToIndex(pick(i))}
            className="flex cursor-pointer snap-center items-center justify-center truncate px-1 text-[19px] font-semibold"
            style={{ height: ITEM, opacity: Math.max(0.22, 1 - distance * 0.33), transform: `scale(${1 - Math.min(distance, 2) * 0.08})` }}
          >
            {format(item)}
          </div>
        );
      })}
    </div>
  );
}
