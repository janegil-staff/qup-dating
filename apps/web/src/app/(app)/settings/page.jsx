// apps/web/src/app/(app)/settings/page.jsx
// Settings: who you want to meet, notifications, privacy, account, language and appearance, and at the bottom
// the legal pages and delete account. Everything saves as soon as it changes.
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GENDERS } from "@qup-dating/shared/schemas";
import { placeLabel } from "@qup-dating/shared/profile-options";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n, useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useTheme } from "@/lib/theme";
import { LanguageSelect } from "@/components/LanguageSelect";
import { LocationPicker } from "@/components/LocationPicker";
import { AccountSettings } from "@/components/AccountSettings";
import { DeleteAccount } from "@/components/DeleteAccount";
import { PinIcon } from "@/components/profile/icons";
import { Card, Chip, SwitchRow } from "@/components/settings/ui";

export default function SettingsPage() {
  const t = useT();
  const { me, setMe } = useMe();
  const router = useRouter();

  // Notifications and privacy switches: show the change at once, put it back if saving fails
  const save = async (change, call) => {
    const before = me;
    setMe({ ...me, ...change, notify: { ...me.notify, ...change.notify } });
    try {
      setMe((await call()).user);
    } catch {
      setMe(before);
    }
  };
  const notify = (kind) => (on) => save({ notify: { [kind]: on } }, () => api.updateSettings({ notify: { [kind]: on } }));

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-16">
      <header className="flex items-center gap-3">
        <Link href="/profile" className="rounded-full p-1 text-xl text-muted hover:bg-tint rtl:-scale-x-100" aria-label={t("nav.profile")}>
          ←
        </Link>
        <h1 className="text-3xl font-bold tracking-tight text-ink">{t("settings.title")}</h1>
      </header>

      <Preferences me={me} setMe={setMe} />

      <Card title={t("settings.notifications")} hint={t("settings.notifyHint")}>
        <div className="divide-y divide-line">
          <SwitchRow label={t("settings.notifyMessages")} checked={me.notify?.messages !== false} onChange={notify("messages")} />
          <SwitchRow label={t("settings.notifyMatches")} checked={me.notify?.matches !== false} onChange={notify("matches")} />
          <SwitchRow label={t("swipe.superLike")} checked={me.notify?.likes !== false} onChange={notify("likes")} />
        </div>
      </Card>

      <Card title={t("settings.privacy")}>
        <div className="divide-y divide-line">
          <SwitchRow
            label={t("settings.showActive")}
            hint={t("settings.showActiveText")}
            checked={me.showActive !== false}
            onChange={(on) => save({ showActive: on }, () => api.updateSettings({ showActive: on }))}
          />
          <SwitchRow
            label={t("settings.allowCalls")}
            hint={t("settings.allowCallsText")}
            checked={me.allowCalls !== false}
            onChange={(on) => save({ allowCalls: on }, () => api.updateSettings({ allowCalls: on }))}
          />
          <SwitchRow
            label={t("settings.pause")}
            hint={t("settings.pauseText")}
            checked={Boolean(me.paused)}
            onChange={(on) => save({ paused: on }, () => api.setPaused(on))}
          />
        </div>
      </Card>

      <AccountSettings />

      <Card title={t("settings.language")}>
        <LanguageSelect signedIn />
      </Card>

      <Appearance />

      <button
        type="button"
        onClick={async () => {
          await api.logout().catch(() => {});
          router.replace("/");
        }}
        className="mx-auto block rounded-full px-4 py-2 text-sm font-medium text-muted hover:bg-tint hover:text-ink"
      >
        {t("auth.signOut")}
      </button>
      <DeleteAccount />
      <p className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted">
        <Link href="/terms" className="hover:text-ink">
          {t("legal.terms")}
        </Link>
        <Link href="/privacy" className="hover:text-ink">
          {t("legal.privacy")}
        </Link>
      </p>
    </div>
  );
}

/** Show me, where I am, how far away and worldwide. Saved a moment after each change. */
function Preferences({ me, setMe }) {
  const t = useT();
  const [form, setForm] = useState({ interestedIn: me.interestedIn ?? [], maxDistanceKm: me.maxDistanceKm, worldwide: Boolean(me.worldwide) });
  const [status, setStatus] = useState({ text: "", error: false });
  const timer = useRef(null);
  const pending = useRef({});

  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    pending.current = { ...pending.current, ...patch };
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const send = pending.current;
      pending.current = {};
      if (send.interestedIn && !send.interestedIn.length) return; // at least one must stay chosen
      try {
        setMe((await api.updateProfile(send)).user);
        setStatus({ text: "✓", error: false });
      } catch (err) {
        setStatus({ text: t(errorKey(err)), error: true });
      }
    }, 600);
  };

  const toggleGender = (g) => {
    const list = form.interestedIn.includes(g) ? form.interestedIn.filter((x) => x !== g) : [...form.interestedIn, g];
    if (list.length) change({ interestedIn: list });
  };

  return (
    <Card title={t("profile.preferences")}>
      <div className="space-y-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink-soft">{t("profile.interestedIn")}</legend>
          <div className="flex flex-wrap gap-2">
            {GENDERS.map((g) => (
              <Chip key={g} active={form.interestedIn.includes(g)} onClick={() => toggleGender(g)}>
                {t(`gender.${g}`)}
              </Chip>
            ))}
          </div>
        </fieldset>
        <YourLocation me={me} setMe={setMe} />
        <div className="space-y-2">
          <label className={`block space-y-1 transition-opacity ${form.worldwide ? "opacity-40" : ""}`}>
            <span className="text-sm font-medium text-ink-soft">{t("profile.maxDistance", { km: form.maxDistanceKm })}</span>
            <input
              type="range"
              min={1}
              max={500}
              value={form.maxDistanceKm}
              disabled={form.worldwide}
              onChange={(e) => change({ maxDistanceKm: Number(e.target.value) })}
              className="w-full accent-brand-600"
            />
          </label>
          <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm font-medium text-ink-soft">
            <input type="checkbox" checked={form.worldwide} onChange={(e) => change({ worldwide: e.target.checked })} className="size-4.5 accent-brand-600" />
            {t("profile.worldwide")}
          </label>
        </div>
        <p role="status" aria-live="polite" className={`min-h-5 text-sm ${status.error ? "font-medium text-error-ink" : "text-muted"}`}>
          {status.text}
        </p>
      </div>
    </Card>
  );
}

/** Where you are, as a city name, with a way to change it. Distances to other people start from here. */
function YourLocation({ me, setMe }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(!me.hasLocation);
  return (
    <div className="space-y-3 rounded-2xl bg-surface-2 p-4">
      <div className="flex items-center gap-3">
        <PinIcon className="size-5 shrink-0 text-rose" />
        <p className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-ink-soft">{t("location.yours")}</span>
          <span className="block truncate font-semibold text-ink">{me.hasLocation ? placeLabel(me.place, locale) || "✓" : "–"}</span>
        </p>
        {me.hasLocation && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="rounded-full px-3 py-1.5 text-sm font-semibold text-rose hover:bg-surface">
            {t("location.change")}
          </button>
        )}
      </div>
      {open && (
        <LocationPicker
          onSaved={(user) => {
            setMe(user);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function Appearance() {
  const t = useT();
  const { mode, setMode } = useTheme();
  const options = [
    ["system", t("settings.themeSystem")],
    ["light", t("settings.themeLight")],
    ["dark", t("settings.themeDark")],
  ];
  return (
    <Card title={t("settings.theme")}>
      <div role="radiogroup" aria-label={t("settings.theme")} className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1">
        {options.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={`rounded-xl px-3 py-2.5 text-sm font-medium transition ${mode === value ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </Card>
  );
}
