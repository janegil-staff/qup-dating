// apps/web/src/components/LocationPicker.jsx
// "Where are you?": search for your city, or use the browser's location. Used in Discover (before the first
// card) and in the profile's preferences. Calls onSaved(user) when the location is stored.
"use client";

import { useEffect, useRef, useState } from "react";
import { placeLabel } from "@qup-dating/shared/profile-options";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { PinIcon } from "@/components/profile/icons";

export function LocationPicker({ onSaved, autoFocus = false }) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState("");
  const [cities, setCities] = useState([]);
  const [searched, setSearched] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef("");

  // Search as you type, a moment after the last key
  useEffect(() => {
    const q = query.trim();
    latest.current = q;
    if (q.length < 2) {
      setCities([]);
      setSearched("");
      return;
    }
    const timer = setTimeout(() => {
      api
        .searchCities(q)
        .then((list) => {
          if (latest.current !== q) return; // an older answer arriving late
          setCities(list);
          setSearched(q);
        })
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const save = async (call) => {
    setBusy(true);
    setError("");
    try {
      const { user } = await call();
      onSaved(user);
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  const useMine = () => {
    if (!("geolocation" in navigator)) return setError(t("location.denied"));
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => save(() => api.updateLocation({ lat: coords.latitude, lng: coords.longitude })),
      () => {
        setBusy(false);
        setError(t("location.denied"));
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 }
    );
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={useMine}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-[#ff5c8a] to-rose py-3 font-semibold text-white shadow-[0_10px_24px_-12px_rgba(236,28,92,0.8)] hover:to-rose-dark disabled:opacity-60"
      >
        <PinIcon className="size-5" /> {t("location.useMine")}
      </button>
      <div className="flex items-center gap-3 text-xs text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" /> {t("location.or")} <span className="h-px flex-1 bg-line" />
      </div>
      <div className="relative">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("location.search")}
          aria-label={t("location.search")}
          autoFocus={autoFocus}
          autoComplete="off"
          className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-ink outline-none placeholder:text-muted focus:border-brand-500 focus:ring-2 focus:ring-line"
        />
        {cities.length > 0 && (
          <ul className="mt-2 overflow-hidden rounded-xl ring-1 ring-line" role="listbox" aria-label={t("location.search")}>
            {cities.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected="false"
                  disabled={busy}
                  onClick={() => save(() => api.setCity(c.id))}
                  className="flex w-full items-center gap-3 bg-surface px-4 py-2.5 text-start text-ink hover:bg-surface-2"
                >
                  <PinIcon className="size-4 shrink-0 text-muted" />
                  <span className="truncate">{placeLabel(c, locale)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {searched && cities.length === 0 && <p className="mt-2 text-sm text-muted">{t("location.noResults")}</p>}
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
