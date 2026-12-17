// apps/web/src/app/(app)/profile/page.jsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { GENDERS } from "@qup-dating/shared/schemas";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { LanguageSelect } from "@/components/LanguageSelect";
import { PhotoGrid } from "@/components/PhotoGrid";
import { DeleteAccount } from "@/components/DeleteAccount";
import { useMe } from "@/lib/me";

const input = "w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-brand-500";

export default function ProfilePage() {
  const t = useT();
  const { me, setMe } = useMe();
  const [form, setForm] = useState({
    name: me.name,
    bio: me.bio,
    gender: me.gender ?? "",
    interestedIn: me.interestedIn ?? [],
    maxDistanceKm: me.maxDistanceKm,
  });
  const [status, setStatus] = useState("");

  const toggle = (g) =>
    setForm((f) => ({ ...f, interestedIn: f.interestedIn.includes(g) ? f.interestedIn.filter((x) => x !== g) : [...f.interestedIn, g] }));

  const save = async (e) => {
    e.preventDefault();
    setStatus("");
    try {
      const patch = { ...form, gender: form.gender || undefined };
      if (!patch.interestedIn.length) delete patch.interestedIn;
      const { user } = await api.updateProfile(patch);
      setMe(user);
      setStatus("✓");
    } catch (err) {
      setStatus(t(errorKey(err)));
    }
  };

  return (
    <div className="space-y-6">
    <div className="rounded-3xl bg-white p-6 shadow">
      <PhotoGrid me={me} setMe={setMe} />
    </div>
    <form onSubmit={save} className="space-y-5 rounded-3xl bg-white p-6 shadow">
      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-600">{t("auth.name")}</span>
        <input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-600">{t("profile.bio")}</span>
        <textarea className={input} rows={4} maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-600">{t("profile.gender")}</legend>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <Chip key={g} active={form.gender === g} onClick={() => setForm({ ...form, gender: g })}>
              {t(`gender.${g}`)}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-600">{t("profile.interestedIn")}</legend>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <Chip key={g} active={form.interestedIn.includes(g)} onClick={() => toggle(g)}>
              {t(`gender.${g}`)}
            </Chip>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-600">{t("profile.maxDistance", { km: form.maxDistanceKm })}</span>
        <input
          type="range"
          min={1}
          max={500}
          value={form.maxDistanceKm}
          onChange={(e) => setForm({ ...form, maxDistanceKm: Number(e.target.value) })}
          className="w-full accent-brand-600"
        />
      </label>
      <div className="space-y-1">
        <span className="block text-sm font-medium text-slate-600">{t("settings.language")}</span>
        <LanguageSelect signedIn />
      </div>
      <div className="flex items-center gap-3">
        <button className="rounded-full bg-brand-600 px-6 py-2.5 font-semibold text-white hover:bg-brand-700">{t("profile.save")}</button>
        <span className="text-sm text-slate-500">{status}</span>
      </div>
    </form>
    <DeleteAccount />
    <p className="flex justify-center gap-5 text-sm text-slate-500">
      <Link href="/terms" className="hover:text-slate-900">
        {t("legal.terms")}
      </Link>
      <Link href="/privacy" className="hover:text-slate-900">
        {t("legal.privacy")}
      </Link>
    </p>
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 ${active ? "bg-brand-600 text-white ring-brand-600" : "ring-slate-200 hover:bg-slate-50"}`}
    >
      {children}
    </button>
  );
}
