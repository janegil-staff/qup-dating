// apps/web/src/components/DeleteAccount.jsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";

/** "Delete account" at the bottom of the profile. Asks for the password (if the account has one), then deletes everything. */
export function DeleteAccount() {
  const t = useT();
  const hasPassword = useMe()?.me?.hasPassword !== false; // accounts made with Google/Apple have none
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.deleteAccount(hasPassword ? password : undefined);
      router.replace("/");
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <div className="text-center">
        <button
          onClick={() => setOpen(true)}
          className="rounded-full px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
        >
          {t("account.delete")}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-3xl border border-red-200 bg-surface p-6 shadow"
      aria-labelledby="delete-title"
    >
      <div>
        <h2 id="delete-title" className="text-lg font-semibold text-ink">
          {t("account.deleteTitle")}
        </h2>
        <p className="mt-1 text-ink-soft">{t("account.deleteText")}</p>
      </div>
      {hasPassword && (
        <label className="block space-y-1">
          <span className="text-sm font-medium text-ink-soft">
            {t("account.confirmPassword")}
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            autoFocus
            className="w-full rounded-xl border border-line px-3 py-2.5 outline-none focus:border-red-500"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setPassword("");
            setError("");
          }}
          className="rounded-full px-5 py-2.5 font-medium text-ink-soft hover:bg-surface-2"
        >
          {t("account.cancel")}
        </button>
        <button
          disabled={busy || (hasPassword && !password)}
          className="rounded-full bg-red-700 px-5 py-2.5 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
        >
          {t("account.deleteForever")}
        </button>
      </div>
    </form>
  );
}
