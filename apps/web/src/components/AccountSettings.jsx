// apps/web/src/components/AccountSettings.jsx
// "Account" on the profile page: email (and its optional confirmation badge), change email (code to the new
// address), change or set a password, pause the profile, and download my data.
"use client";

import Link from "next/link";
import { useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { MailCheckIcon } from "@/components/profile/icons";

const input =
  "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-ink outline-none transition focus:border-rose focus:ring-4 focus:ring-rose/10";

export function AccountSettings() {
  const t = useT();
  const { me, setMe } = useMe();
  const [open, setOpen] = useState(null); // "email" | "password" | null
  const [note, setNote] = useState("");
  const toggle = (which) => {
    setOpen((o) => (o === which ? null : which));
    setNote("");
  };
  const done = (text) => {
    setOpen(null);
    setNote(text);
  };

  return (
    <section className="rounded-3xl bg-surface p-6 shadow-sm ring-1 ring-line" aria-labelledby="account-title">
      <h2 id="account-title" className="text-lg font-semibold text-ink">
        {t("settings.account")}
      </h2>

      {/* Email and its badge */}
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-0 flex-1 truncate font-medium text-ink">{me.email}</span>
        {me.emailVerified ? (
          <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-sm font-medium text-emerald-700 [[data-theme=dark]_&]:text-emerald-300">
            <MailCheckIcon className="size-4" /> {t("profile.emailConfirmed")}
          </span>
        ) : (
          <Link href="/confirm-email" className="rounded-full bg-rose px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-rose-dark">
            {t("settings.confirmEmail")}
          </Link>
        )}
      </div>
      {!me.emailVerified && <p className="mt-1 text-sm text-muted">{t("settings.confirmEmailText")}</p>}

      {note && (
        <p role="status" className="mt-4 rounded-2xl bg-tint px-4 py-3 text-sm font-medium text-ink-soft">
          {note}
        </p>
      )}

      <div className="mt-5 divide-y divide-line border-t border-line">
        <Row label={t("settings.changeEmail")} open={open === "email"} onToggle={() => toggle("email")}>
          <ChangeEmail me={me} onDone={(user) => (setMe(user), done(t("settings.emailChanged", { email: user.email })))} />
        </Row>
        <Row label={t(me.hasPassword ? "settings.changePassword" : "settings.setPassword")} open={open === "password"} onToggle={() => toggle("password")}>
          <ChangePassword me={me} onDone={(user) => (setMe(user), done(t("settings.passwordChanged")))} />
        </Row>
        <Pause me={me} setMe={setMe} />
        <div className="flex flex-wrap items-center gap-3 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink">{t("settings.downloadData")}</p>
            <p className="text-sm text-muted">{t("settings.downloadText")}</p>
          </div>
          <a href={api.exportUrl} download className="rounded-full px-4 py-2 text-sm font-semibold text-rose ring-1 ring-rose/40 hover:bg-tint">
            {t("settings.downloadData")}
          </a>
        </div>
      </div>
    </section>
  );
}

function Row({ label, open, onToggle, children }) {
  return (
    <div className="py-1">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between py-3 text-start font-medium text-ink hover:text-rose">
        {label}
        <svg viewBox="0 0 24 24" className={`size-4 text-muted transition ${open ? "rotate-180" : ""}`} aria-hidden="true">
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && <div className="pb-4">{children}</div>}
    </div>
  );
}

function useSubmit() {
  const t = useT();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, run };
}

const Error = ({ children }) =>
  children ? (
    <p role="alert" className="text-sm font-medium text-error-ink">
      {children}
    </p>
  ) : null;

function SaveButton({ busy, children }) {
  return (
    <button disabled={busy} className="rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-dark disabled:opacity-60">
      {children}
    </button>
  );
}

function ChangePassword({ me, onDone }) {
  const t = useT();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const { error, busy, run } = useSubmit();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => onDone((await api.changePassword(me.hasPassword ? current : undefined, next)).user));
      }}
    >
      {me.hasPassword && (
        <label className="block space-y-1">
          <span className="text-sm font-medium text-ink-soft">{t("settings.currentPassword")}</span>
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required className={input} />
        </label>
      )}
      <label className="block space-y-1">
        <span className="text-sm font-medium text-ink-soft">{t("auth.newPassword")}</span>
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required className={input} />
      </label>
      <Error>{error}</Error>
      <SaveButton busy={busy}>{t("profile.save")}</SaveButton>
    </form>
  );
}

function ChangeEmail({ me, onDone }) {
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sentTo, setSentTo] = useState(null);
  const [code, setCode] = useState("");
  const { error, busy, run } = useSubmit();

  if (sentTo)
    return (
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => onDone((await api.confirmEmailChange(code)).user));
        }}
      >
        <p className="text-sm text-ink-soft">{t("settings.emailCodeSent", { email: sentTo })}</p>
        <label className="block space-y-1">
          <span className="text-sm font-medium text-ink-soft">{t("confirm.code")}</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            autoFocus
            className={`${input} max-w-48 text-center text-2xl font-semibold tracking-[0.4em] tabular-nums`}
            dir="ltr"
          />
        </label>
        <Error>{error}</Error>
        <SaveButton busy={busy || code.length !== 6}>{t("confirm.submit")}</SaveButton>
      </form>
    );

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api.changeEmail(email, me.hasPassword ? password : undefined);
          setSentTo(email.trim().toLowerCase());
        });
      }}
    >
      <label className="block space-y-1">
        <span className="text-sm font-medium text-ink-soft">{t("settings.newEmail")}</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required className={input} />
      </label>
      {me.hasPassword && (
        <label className="block space-y-1">
          <span className="text-sm font-medium text-ink-soft">{t("account.confirmPassword")}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required className={input} />
        </label>
      )}
      <Error>{error}</Error>
      <SaveButton busy={busy}>{t("settings.sendCode")}</SaveButton>
    </form>
  );
}

function Pause({ me, setMe }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const flip = async () => {
    setBusy(true);
    try {
      setMe((await api.setPaused(!me.paused)).user);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-4 py-4">
      <div className="min-w-0 flex-1">
        <p id="pause-label" className="font-medium text-ink">
          {t("settings.pause")}
        </p>
        <p className="text-sm text-muted">{t("settings.pauseText")}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(me.paused)}
        aria-labelledby="pause-label"
        disabled={busy}
        onClick={flip}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${me.paused ? "bg-rose" : "bg-line"} disabled:opacity-60`}
      >
        <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${me.paused ? "start-6" : "start-1"}`} />
      </button>
    </div>
  );
}
