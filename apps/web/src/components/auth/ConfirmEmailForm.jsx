// apps/web/src/components/auth/ConfirmEmailForm.jsx
// Confirming the email (optional; earns the "Email confirmed" badge). Opened from the profile, it sends a fresh
// code. Six boxes on top of one real input, so typing, pasting and the browser's one-time-code autofill all work.
// Sends by itself when all six digits are in.
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { FormError, SubmitButton } from "@/components/AuthForm";
import { MailIcon } from "@/components/auth/AuthIcons";

const LENGTH = 6;
const RESEND_WAIT = 60; // seconds before another code can be asked for

export function ConfirmEmailForm() {
  const t = useT();
  const router = useRouter();
  const input = useRef(null);
  const [me, setMe] = useState(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_WAIT);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    api
      .me()
      .then(({ user }) => {
        if (user.emailVerified) return router.replace("/profile");
        setMe(user);
        api.resendCode().catch(() => {}); // a fresh code each time this opens
      })
      .catch(() => router.replace("/sign-in"));
  }, [router]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const submit = async (value = code) => {
    if (value.length !== LENGTH || busy) return;
    setBusy(true);
    setError("");
    setNote("");
    try {
      await api.verifyEmail(value);
      router.replace("/profile");
    } catch (err) {
      setError(t(errorKey(err)));
      setCode("");
      setBusy(false);
      input.current?.focus();
    }
  };

  const change = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, LENGTH);
    setCode(digits);
    if (error) setError("");
    if (digits.length === LENGTH) submit(digits);
  };

  const resend = async () => {
    setWait(RESEND_WAIT);
    setError("");
    await api.resendCode().catch(() => {});
    setNote(t("confirm.resent"));
    input.current?.focus();
  };

  if (!me) return <div className="h-64 animate-pulse rounded-3xl bg-tint" />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-5"
    >
      <p className="flex items-center justify-center gap-2 text-sm font-medium text-muted">
        <MailIcon className="size-4 shrink-0" />
        <span className="truncate">{t("confirm.sentTo", { email: me.email })}</span>
      </p>

      <label className="relative block" dir="ltr">
        <span className="sr-only">{t("confirm.code")}</span>
        <input
          ref={input}
          value={code}
          onChange={change}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={LENGTH}
          autoFocus
          readOnly={busy} // stays focused, so they can type again right after a wrong code
          aria-invalid={Boolean(error)}
          className="absolute inset-0 z-10 w-full cursor-text opacity-0"
        />
        <span className="grid grid-cols-6 gap-2 sm:gap-3" aria-hidden="true">
          {Array.from({ length: LENGTH }, (_, i) => {
            const active = focused && !busy && i === Math.min(code.length, LENGTH - 1);
            return (
              <span
                key={i}
                className={`flex aspect-[4/5] items-center justify-center rounded-2xl border bg-surface text-3xl font-semibold tabular-nums text-ink transition ${
                  error ? "border-error-ink/60" : active ? "border-rose ring-4 ring-rose/15" : code[i] ? "border-rose/40" : "border-line"
                }`}
              >
                {code[i] ?? (active ? <span className="h-8 w-0.5 animate-pulse rounded bg-rose" /> : "")}
              </span>
            );
          })}
        </span>
      </label>

      {error && <FormError>{error}</FormError>}
      {note && !error && (
        <p role="status" className="text-center text-sm font-medium text-ink-soft">
          {note}
        </p>
      )}

      <SubmitButton disabled={busy || code.length !== LENGTH}>{t("confirm.submit")}</SubmitButton>

      <div className="space-y-2 text-center text-sm">
        <p>
          <button
            type="button"
            onClick={resend}
            disabled={wait > 0}
            className="font-semibold text-rose underline-offset-4 hover:underline disabled:text-muted disabled:no-underline"
          >
            {wait > 0 ? t("confirm.resendIn", { seconds: wait }) : t("confirm.resend")}
          </button>
        </p>
        <p className="text-muted">{t("confirm.spam")}</p>
        <p>
          <Link href="/profile" className="font-medium text-muted underline-offset-4 hover:text-ink hover:underline">
            {t("confirm.later")}
          </Link>
        </p>
      </div>
    </form>
  );
}
