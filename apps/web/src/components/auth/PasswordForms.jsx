// apps/web/src/components/auth/PasswordForms.jsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { Field, FormError, SubmitButton } from "@/components/AuthForm";
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon } from "@/components/auth/AuthIcons";

function BackToSignIn() {
  const t = useT();
  return (
    <p className="pt-2 text-center">
      <Link href="/sign-in" className="font-semibold text-rose underline-offset-4 hover:underline">
        {t("auth.backToSignIn")}
      </Link>
    </p>
  );
}

/** /forgot-password: asks for the email. The answer is the same whether the account exists or not. */
export function ForgotForm() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="space-y-4">
        <div role="status" className="flex gap-3 rounded-2xl bg-white px-5 py-4 text-plum shadow-[0_1px_2px_rgba(45,10,36,0.04)] ring-1 ring-petal">
          <MailIcon className="mt-0.5 size-6 shrink-0 text-rose" />
          <p className="leading-relaxed">{t("auth.linkSent")}</p>
        </div>
        <BackToSignIn />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field icon={MailIcon} label={t("auth.email")}>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus placeholder={t("auth.email")} />
      </Field>
      {error && <FormError>{error}</FormError>}
      <SubmitButton disabled={busy}>{t("auth.sendLink")}</SubmitButton>
      <BackToSignIn />
    </form>
  );
}

/** /reset-password?token=…: choose a new password; signs in and goes to Discover. */
export function ResetForm({ token }) {
  const t = useT();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(token ? "" : t("errors.resetExpired"));
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.resetPassword(token, password);
      router.replace("/discover");
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };

  const expired = error === t("errors.resetExpired");

  return (
    <form onSubmit={submit} className="space-y-4">
      {!expired && (
        <Field
          icon={LockIcon}
          label={t("auth.newPassword")}
          after={
            <button
              type="button"
              onClick={() => setShow(!show)}
              className="rounded-full p-1 text-plum/50 hover:text-rose"
              aria-label={t("auth.newPassword")}
              aria-pressed={show}
            >
              {show ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          }
        >
          <input
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
            autoFocus
            placeholder={t("auth.newPassword")}
          />
        </Field>
      )}
      {error && <FormError>{error}</FormError>}
      {expired ? (
        <Link
          href="/forgot-password"
          className="flex w-full items-center justify-center rounded-full bg-linear-to-r from-[#ff4f86] to-rose py-4 text-lg font-semibold text-white shadow-[0_12px_30px_-10px_rgba(236,28,92,0.7)] hover:to-rose-dark"
        >
          {t("auth.sendLink")}
        </Link>
      ) : (
        <SubmitButton disabled={busy || !token}>{t("auth.savePassword")}</SubmitButton>
      )}
      <BackToSignIn />
    </form>
  );
}
