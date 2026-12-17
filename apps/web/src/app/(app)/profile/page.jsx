// apps/web/src/app/(app)/profile/page.jsx
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { GENDERS } from "@qup-dating/shared/schemas";
import { LANGUAGES } from "@qup-dating/shared/languages";
import {
  GOALS,
  GOAL_KEYS,
  HEIGHT_MAX,
  HEIGHT_MIN,
  INTERESTS,
  INTEREST_KEYS,
  MAX_INTERESTS,
  MAX_LANGUAGES,
  MAX_PROMPTS,
  PROMPTS,
  PROMPT_MAX_LENGTH,
  placeLabel,
  profileCompleteness,
} from "@qup-dating/shared/profile-options";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n, useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { LanguageSelect } from "@/components/LanguageSelect";
import { PhotoGrid } from "@/components/PhotoGrid";
import { DeleteAccount } from "@/components/DeleteAccount";
import { AccountSettings } from "@/components/AccountSettings";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { Verify } from "@/components/profile/Verify";
import { LocationPicker } from "@/components/LocationPicker";
import { PinIcon } from "@/components/profile/icons";
import { XIcon } from "@/components/profile/icons";
import { useMe } from "@/lib/me";
import { useTheme } from "@/lib/theme";

const input = "w-full rounded-xl border border-line bg-surface px-3 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-line";
const HEIGHTS = Array.from({ length: HEIGHT_MAX - HEIGHT_MIN + 1 }, (_, i) => HEIGHT_MIN + i).filter((h) => h >= 140 && h <= 215);

const fromMe = (me) => ({
  name: me.name,
  bio: me.bio ?? "",
  gender: me.gender ?? "",
  interestedIn: me.interestedIn ?? [],
  maxDistanceKm: me.maxDistanceKm,
  worldwide: Boolean(me.worldwide),
  prompts: me.prompts ?? [],
  interests: me.interests ?? [],
  heightCm: me.heightCm ?? null,
  job: me.job ?? "",
  goal: me.goal ?? null,
  languages: me.languages ?? [],
});

export default function ProfilePage() {
  const t = useT();
  const { me, setMe } = useMe();
  const [form, setForm] = useState(() => fromMe(me));
  const [status, setStatus] = useState({ text: "", error: false });
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  // The meter follows what's on screen, photos from the saved profile (they save themselves)
  const draft = { ...me, ...form, prompts: form.prompts.filter((p) => p.answer.trim()) };
  const { percent, next } = profileCompleteness(draft);

  const toggle = (list, value, max) =>
    list.includes(value) ? list.filter((x) => x !== value) : list.length < max ? [...list, value] : list;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ text: "", error: false });
    try {
      const patch = {
        ...form,
        gender: form.gender || undefined,
        job: form.job.trim(),
        prompts: form.prompts.map((p) => ({ ...p, answer: p.answer.trim() })).filter((p) => p.answer),
      };
      if (!patch.interestedIn.length) delete patch.interestedIn;
      const { user } = await api.updateProfile(patch);
      setMe(user);
      setForm(fromMe(user));
      setStatus({ text: "✓", error: false });
    } catch (err) {
      setStatus({ text: t(errorKey(err)), error: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-28">
      <Meter percent={percent} next={next} onPreview={() => setPreview(true)} />

      <Card>
        <PhotoGrid me={me} setMe={setMe} />
      </Card>

      <Verify me={me} setMe={setMe} />

      <form id="profile-form" onSubmit={save} className="space-y-5">
        <Card title={t("profile.bio")}>
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-ink-soft">{t("auth.name")}</span>
              <input className={input} value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={50} />
            </label>
            <textarea className={input} rows={4} maxLength={500} value={form.bio} onChange={(e) => set({ bio: e.target.value })} aria-label={t("profile.bio")} />
          </div>
        </Card>

        <Card title={t("profile.prompts")} hint={t("profile.promptsHint")}>
          <PromptsEditor prompts={form.prompts} onChange={(prompts) => set({ prompts })} />
        </Card>

        <Card title={t("profile.interests")} hint={`${t("profile.interestsHint", { max: MAX_INTERESTS })} · ${form.interests.length}/${MAX_INTERESTS}`}>
          <div className="flex flex-wrap gap-2">
            {INTEREST_KEYS.map((key) => {
              const on = form.interests.includes(key);
              return (
                <Chip key={key} active={on} disabled={!on && form.interests.length >= MAX_INTERESTS} onClick={() => set({ interests: toggle(form.interests, key, MAX_INTERESTS) })}>
                  {INTERESTS[key]} {t(`interest.${key}`)}
                </Chip>
              );
            })}
          </div>
        </Card>

        <Card title={t("profile.goal")}>
          <div className="grid gap-2 sm:grid-cols-2">
            {GOAL_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={form.goal === key}
                onClick={() => set({ goal: form.goal === key ? null : key })}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-start font-medium ring-1 transition ${
                  form.goal === key ? "bg-tint ring-2 ring-brand-600" : "ring-line hover:bg-surface-2"
                }`}
              >
                <span className="text-2xl">{GOALS[key]}</span> {t(`goal.${key}`)}
              </button>
            ))}
          </div>
        </Card>

        <Card title={t("profile.basics")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-ink-soft">{t("profile.height")}</span>
              <select className={input} value={form.heightCm ?? ""} onChange={(e) => set({ heightCm: e.target.value ? Number(e.target.value) : null })}>
                <option value="">–</option>
                {HEIGHTS.map((h) => (
                  <option key={h} value={h}>
                    {h} cm
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-medium text-ink-soft">{t("profile.job")}</span>
              <input className={input} value={form.job} onChange={(e) => set({ job: e.target.value })} maxLength={60} />
            </label>
            <div className="space-y-2 sm:col-span-2">
              <span className="block text-sm font-medium text-ink-soft">{t("profile.languages")}</span>
              <LanguagesEditor languages={form.languages} onChange={(languages) => set({ languages })} />
            </div>
          </div>
        </Card>

        <Card title={t("profile.preferences")}>
          <div className="space-y-5">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink-soft">{t("profile.gender")}</legend>
              <div className="flex flex-wrap gap-2">
                {GENDERS.map((g) => (
                  <Chip key={g} active={form.gender === g} onClick={() => set({ gender: g })}>
                    {t(`gender.${g}`)}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink-soft">{t("profile.interestedIn")}</legend>
              <div className="flex flex-wrap gap-2">
                {GENDERS.map((g) => (
                  <Chip key={g} active={form.interestedIn.includes(g)} onClick={() => set({ interestedIn: toggle(form.interestedIn, g, GENDERS.length) })}>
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
                  onChange={(e) => set({ maxDistanceKm: Number(e.target.value) })}
                  className="w-full accent-brand-600"
                />
              </label>
              <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm font-medium text-ink-soft">
                <input type="checkbox" checked={form.worldwide} onChange={(e) => set({ worldwide: e.target.checked })} className="size-4.5 accent-brand-600" />
                {t("profile.worldwide")}
              </label>
            </div>
          </div>
        </Card>
      </form>

      <Card title={t("settings.language")}>
        <LanguageSelect signedIn />
      </Card>

      <Appearance />

      <AccountSettings />

      <DeleteAccount />
      <p className="flex justify-center gap-5 text-sm text-muted">
        <Link href="/terms" className="hover:text-ink">
          {t("legal.terms")}
        </Link>
        <Link href="/privacy" className="hover:text-ink">
          {t("legal.privacy")}
        </Link>
      </p>

      {/* Save bar */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <span role="status" className={`flex-1 text-sm ${status.error ? "font-medium text-red-700" : "text-muted"}`}>
            {status.text}
          </span>
          <button
            form="profile-form"
            disabled={saving}
            className="rounded-full bg-linear-to-r from-[#ff5c8a] to-rose px-8 py-3 font-semibold text-white shadow-[0_10px_24px_-10px_rgba(236,28,92,0.8)] hover:to-rose-dark disabled:opacity-60"
          >
            {t("profile.save")}
          </button>
        </div>
      </div>

      {preview && <Preview person={{ ...me, ...draft, distanceKm: null }} onClose={() => setPreview(false)} />}
    </div>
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

function Meter({ percent, next, onPreview }) {
  const t = useT();
  return (
    <section className="overflow-hidden rounded-3xl bg-plum p-6 text-white shadow">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{t("profile.edit")}</h1>
          <p className="mt-1 text-white/75">
            {t("profile.complete", { percent })}
            {next && <span className="text-white/55"> · {t("profile.next", { item: t(next) })}</span>}
          </p>
        </div>
        <button onClick={onPreview} className="shrink-0 rounded-full bg-surface/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/30 hover:bg-surface/25">
          {t("swipe.viewProfile")}
        </button>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface/15" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-linear-to-r from-[#ff5c8a] to-rose transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </div>
    </section>
  );
}

function PromptsEditor({ prompts, onChange }) {
  const t = useT();
  const used = prompts.map((p) => p.key);
  const update = (i, patch) => onChange(prompts.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <div className="space-y-3">
      {prompts.map((p, i) => (
        <div key={i} className="rounded-2xl bg-tint p-4">
          <div className="flex items-center gap-2">
            <select
              value={p.key}
              onChange={(e) => update(i, { key: e.target.value })}
              className="min-w-0 flex-1 rounded-lg bg-transparent py-1 text-sm font-semibold text-rose outline-none focus-visible:ring-2 focus-visible:ring-rose/40"
              aria-label={t("profile.choosePrompt")}
            >
              {PROMPTS.filter((key) => key === p.key || !used.includes(key)).map((key) => (
                <option key={key} value={key}>
                  {t(`prompt.${key}`)}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => onChange(prompts.filter((_, j) => j !== i))} className="rounded-full p-1.5 text-ink/50 hover:bg-surface hover:text-ink" aria-label={t("profile.remove")}>
              <XIcon className="size-4" />
            </button>
          </div>
          <textarea
            value={p.answer}
            onChange={(e) => update(i, { answer: e.target.value })}
            maxLength={PROMPT_MAX_LENGTH}
            rows={2}
            placeholder={t("profile.answerPlaceholder")}
            className="mt-2 w-full resize-none rounded-xl bg-surface px-3 py-2.5 text-lg font-medium text-ink outline-none ring-1 ring-line placeholder:font-normal placeholder:text-ink/35 focus:ring-2 focus:ring-rose/50"
          />
          <p className="mt-1 text-end text-xs text-ink/40">
            {p.answer.length}/{PROMPT_MAX_LENGTH}
          </p>
        </div>
      ))}
      {prompts.length < MAX_PROMPTS && (
        <button
          type="button"
          onClick={() => onChange([...prompts, { key: PROMPTS.find((k) => !used.includes(k)), answer: "" }])}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-4 font-semibold text-rose hover:border-rose hover:bg-tint"
        >
          + {t("profile.choosePrompt")}
        </button>
      )}
    </div>
  );
}

function LanguagesEditor({ languages, onChange }) {
  const t = useT();
  const rest = useMemo(() => LANGUAGES.filter((l) => !languages.includes(l.code)), [languages]);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {languages.map((code) => (
        <span key={code} className="flex items-center gap-1 rounded-full bg-brand-600 py-1.5 ps-4 pe-2 text-sm font-medium text-white">
          {LANGUAGES.find((l) => l.code === code)?.name ?? code}
          <button type="button" onClick={() => onChange(languages.filter((c) => c !== code))} className="rounded-full p-1 hover:bg-surface/20" aria-label={t("profile.remove")}>
            <XIcon className="size-3" />
          </button>
        </span>
      ))}
      {languages.length < MAX_LANGUAGES && (
        <select
          value=""
          onChange={(e) => e.target.value && onChange([...languages, e.target.value])}
          className="rounded-full border border-dashed border-line bg-surface px-4 py-1.5 text-sm text-ink-soft outline-none hover:border-brand-500"
          aria-label={t("profile.languages")}
        >
          <option value="">+</option>
          {rest.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function Preview({ person, onClose }) {
  const [expanded, setExpanded] = useState(false);
  const t = useT();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true">
      <div className="card-size relative" onClick={(e) => e.stopPropagation()}>
        <ProfileCard person={person} expanded={expanded} onExpand={setExpanded} />
        <button onClick={onClose} className="absolute -top-12 end-0 rounded-full bg-surface/15 p-2.5 text-white hover:bg-surface/25" aria-label={t("swipe.close")}>
          <XIcon className="size-5" />
        </button>
      </div>
    </div>
  );
}

function Card({ title, hint, children }) {
  return (
    <section className="rounded-3xl bg-surface p-6 shadow-sm ring-1 ring-line">
      {title && <h2 className="text-lg font-semibold text-ink">{title}</h2>}
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

function Chip({ active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${
        active ? "bg-brand-600 text-white ring-brand-600" : "bg-surface ring-line hover:bg-surface-2 disabled:opacity-40 disabled:hover:bg-surface"
      }`}
    >
      {children}
    </button>
  );
}
