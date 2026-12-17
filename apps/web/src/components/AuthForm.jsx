// apps/web/src/components/AuthForm.jsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n } from "@/lib/i18n-client";
import { api } from "@/lib/api";

const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export function AuthForm({ mode }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const signUp = mode === "signUp";
  const [form, setForm] = useState({ name: "", email: "", password: "", birthDate: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (signUp) await api.register({ ...form, locale });
      else await api.login({ email: form.email, password: form.password });
      router.push("/discover");
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-6 shadow-xl sm:p-8">
      <h1 className="text-2xl font-bold">{t(signUp ? "auth.signUp" : "auth.signIn")}</h1>
      {signUp && (
        <Field label={t("auth.name")}>
          <input className={input} value={form.name} onChange={set("name")} autoComplete="given-name" required />
        </Field>
      )}
      <Field label={t("auth.email")}>
        <input className={input} type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
      </Field>
      <Field label={t("auth.password")}>
        <input
          className={input}
          type="password"
          value={form.password}
          onChange={set("password")}
          autoComplete={signUp ? "new-password" : "current-password"}
          required
        />
      </Field>
      {signUp && (
        <Field label={t("auth.birthDate")}>
          <input className={input} type="date" value={form.birthDate} onChange={set("birthDate")} required />
        </Field>
      )}
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
        {t(signUp ? "auth.signUp" : "auth.signIn")}
      </button>
      <Link href={signUp ? "/sign-in" : "/sign-up"} className="block text-center text-sm text-brand-700 hover:underline">
        {t(signUp ? "auth.haveAccount" : "auth.noAccount")}
      </Link>
    </form>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}
