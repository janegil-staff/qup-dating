// apps/web/src/components/AuthForm.jsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorKey, withSlots } from "@qup-dating/shared/i18n";
import { GENDERS } from "@qup-dating/shared/schemas";
import { useI18n, useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import {
  AlertIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  UserIcon,
} from "@/components/auth/AuthIcons";
import { GOOGLE_CLIENT_ID, GoogleButton } from "@/components/auth/GoogleButton";
import { BirthDatePicker } from "@/components/auth/BirthDatePicker";

export function AuthForm({ mode }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const signUp = mode === "signUp";
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    birthDate: "",
    gender: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const [finishing, setFinishing] = useState(null); // { signupToken, name, email } after Google, for a new account

  const withGoogle = async (idToken) => {
    setError("");
    try {
      const res = await api.social({ provider: "google", idToken });
      if (res.needsProfile) setFinishing(res);
      else router.push("/discover");
    } catch (err) {
      setError(t(errorKey(err)));
    }
  };

  if (finishing)
    return (
      <FinishSignup
        start={finishing}
        onDone={() => router.push("/discover")}
        onBack={() => setFinishing(null)}
      />
    );

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (signUp) await api.register({ ...form, gender: form.gender || undefined, locale });
      else await api.login({ email: form.email, password: form.password });
      router.push("/discover");
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate={false}>
      {GOOGLE_CLIENT_ID && (
        <>
          <GoogleButton locale={locale} onToken={withGoogle} />
          <p
            className="flex items-center gap-3 py-1 text-sm text-muted"
            aria-hidden="true"
          >
            <span className="h-px flex-1 bg-line" /> {t("auth.orEmail")}{" "}
            <span className="h-px flex-1 bg-line" />
          </p>
        </>
      )}
      {signUp && (
        <Field icon={UserIcon} label={t("auth.name")}>
          <input
            value={form.name}
            onChange={set("name")}
            autoComplete="given-name"
            required
            placeholder={t("auth.name")}
          />
        </Field>
      )}
      <Field icon={MailIcon} label={t("auth.email")}>
        <input
          type="email"
          value={form.email}
          onChange={set("email")}
          autoComplete="email"
          required
          placeholder={t("auth.email")}
        />
      </Field>
      <Field
        icon={LockIcon}
        label={t("auth.password")}
        after={
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="rounded-full p-1 text-muted hover:text-rose"
            aria-label={t("auth.password")}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        }
      >
        <input
          type={showPassword ? "text" : "password"}
          value={form.password}
          onChange={set("password")}
          autoComplete={signUp ? "new-password" : "current-password"}
          required
          placeholder={t("auth.password")}
        />
      </Field>
      {!signUp && (
        <p className="-mt-1 text-end">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-muted underline-offset-4 hover:text-rose hover:underline"
          >
            {t("auth.forgot")}
          </Link>
        </p>
      )}
      {signUp && (
        <>
          <BirthDatePicker
            label={t("auth.birthDate")}
            value={form.birthDate}
            onChange={(birthDate) => setForm((f) => ({ ...f, birthDate }))}
          />
          <GenderPicker value={form.gender} onChange={(gender) => setForm((f) => ({ ...f, gender }))} />
        </>
      )}

      {error && <FormError>{error}</FormError>}
      {signUp && <Agreement t={t} />}
      <SubmitButton disabled={busy}>
        {t(signUp ? "auth.signUp" : "auth.signIn")}
      </SubmitButton>

      <p className="pt-2 text-center">
        <Link
          href={signUp ? "/sign-in" : "/sign-up"}
          className="font-semibold text-rose underline-offset-4 hover:underline"
        >
          {t(signUp ? "auth.haveAccount" : "auth.noAccount")}
        </Link>
      </p>
    </form>
  );
}

/** After "Continue with Google" for someone new: Google doesn't tell us the birth date, and 18+ is checked on it. */
function FinishSignup({ start, onDone, onBack }) {
  const { t, locale } = useI18n();
  const [name, setName] = useState(start.name ?? "");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.socialComplete({
        signupToken: start.signupToken,
        name,
        birthDate,
        gender: gender || undefined,
        locale,
      });
      onDone();
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="text-center">
        <h2 className="text-2xl font-semibold">{t("auth.finishTitle")}</h2>
        <p className="mt-1 text-muted">{t("auth.finishText")}</p>
        <p className="mt-2 text-sm font-medium text-muted">{start.email}</p>
      </div>
      <Field icon={UserIcon} label={t("auth.name")}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="given-name"
          required
          placeholder={t("auth.name")}
        />
      </Field>
      <BirthDatePicker label={t("auth.birthDate")} value={birthDate} onChange={setBirthDate} />
      <GenderPicker value={gender} onChange={setGender} />
      {error && <FormError>{error}</FormError>}
      <Agreement t={t} />
      <SubmitButton disabled={busy}>{t("auth.finish")}</SubmitButton>
      <p className="pt-2 text-center">
        <button
          type="button"
          onClick={onBack}
          className="font-semibold text-rose underline-offset-4 hover:underline"
        >
          {t("auth.backToSignIn")}
        </button>
      </p>
    </form>
  );
}

/** "By creating an account, you agree to the Terms of use and the Privacy policy." with both as links. */
function Agreement({ t }) {
  const links = { terms: "/terms", privacy: "/privacy" };
  return (
    <p className="px-2 text-center text-sm leading-relaxed text-muted">
      {withSlots(t, "legal.agree", ["terms", "privacy"]).map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <Link
            key={i}
            href={links[part.slot]}
            target="_blank"
            className="font-medium text-ink underline underline-offset-2 hover:text-rose"
          >
            {t(`legal.${part.slot}`)}
          </Link>
        ),
      )}
    </p>
  );
}

export function FormError({ children }) {
  return (
    <p
      role="alert"
      className="flex items-center gap-2 rounded-2xl bg-error-bg px-4 py-3 text-sm font-medium text-error-ink"
    >
      <AlertIcon className="size-5 shrink-0" />
      {children}
    </p>
  );
}

export function SubmitButton({ children, disabled }) {
  return (
    <button
      disabled={disabled}
      className="flex w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-[#ff4f86] to-rose py-4 text-lg font-semibold text-white shadow-[0_12px_30px_-10px_rgba(236,28,92,0.7)] transition hover:to-rose-dark disabled:opacity-60"
    >
      {children}
      <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
        →
      </span>
    </button>
  );
}

/** Input with an icon in front. The label is for screen readers; the placeholder shows it visually. */
export function Field({ icon: Icon, label, hint, after, children }) {
  return (
    <label className="block">
      <span
        className={
          hint
            ? "mb-1.5 block ps-1 text-sm font-medium text-muted"
            : "sr-only"
        }
      >
        {label}
      </span>
      <span className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 shadow-[0_1px_2px_rgba(45,10,36,0.04)] transition focus-within:border-rose focus-within:ring-4 focus-within:ring-rose/10">
        <Icon className="size-5 shrink-0 text-muted" />
        <span className="flex-1 [&>input]:w-full [&>input]:bg-transparent [&>input]:py-3.5 [&>input]:text-ink [&>input]:outline-none [&>input]:focus-visible:outline-none [&>input]:placeholder:text-muted">
          {children}
        </span>
        {after}
      </span>
    </label>
  );
}

/** "I am": woman, man or non-binary. "Show me" starts from the answer (changeable in settings). */
function GenderPicker({ value, onChange }) {
  const t = useT();
  return (
    <fieldset>
      <legend className="mb-1.5 ms-1 text-sm font-medium text-muted">{t("profile.gender")}</legend>
      <div role="radiogroup" className="grid grid-cols-3 gap-2">
        {GENDERS.map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={value === g}
            onClick={() => onChange(g)}
            className={`rounded-2xl border px-2 py-3.5 font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose/20 ${
              value === g ? "border-rose bg-rose text-white" : "border-line bg-surface text-ink hover:border-rose/50"
            }`}
          >
            {t(`gender.${g}`)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
