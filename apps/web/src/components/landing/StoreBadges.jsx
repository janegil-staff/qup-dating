// apps/web/src/components/landing/StoreBadges.jsx
// App Store (live) and Google Play (coming soon) badges for the landing page.

export const APP_STORE_URL = "https://apps.apple.com/us/app/qup-dating/id6849363629";

function AppleLogo({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

function PlayLogo({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M3.6 1.8 13.3 11.5 3.6 21.2c-.3-.2-.5-.6-.5-1.1V2.9c0-.5.2-.9.5-1.1Z" fill="#2196f3" />
      <path d="M16.6 8.2 13.3 11.5 3.6 1.8c.3-.2.8-.2 1.3.1l11.7 6.3Z" fill="#34a853" />
      <path d="M20.2 10.2c.9.5.9 2 0 2.6l-3.5 1.9-3.4-3.2 3.3-3.3 3.6 2Z" fill="#fbbc04" />
      <path d="M16.7 14.8 4.9 21.1c-.5.3-1 .3-1.3.1l9.7-9.7 3.4 3.3Z" fill="#ea4335" />
    </svg>
  );
}

const base =
  "inline-flex h-14 min-w-[10.5rem] items-center gap-3 rounded-2xl px-4 text-start transition duration-200";

/**
 * `tone="light"` is for dark backgrounds (the plum closing band),
 * the default follows the page theme.
 */
export function StoreBadges({ t, tone = "theme", className = "" }) {
  const soon =
    tone === "light"
      ? "border border-dashed border-white/35 text-white/70"
      : "border border-dashed border-line bg-surface/60 text-muted";

  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <a
        href={APP_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${t("landing.storeDownload")} App Store`}
        className={`${base} bg-black text-white shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)] ring-1 ring-white/15 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-12px_rgba(0,0,0,0.7)] hover:ring-white/30`}
      >
        <AppleLogo className="size-7 shrink-0" />
        <span className="flex flex-col leading-none">
          <span className="text-[0.7rem] font-medium tracking-wide opacity-85">{t("landing.storeDownload")}</span>
          <span className="mt-1 text-xl font-semibold tracking-tight" dir="ltr">App Store</span>
        </span>
      </a>

      <button
        type="button"
        disabled
        aria-disabled="true"
        aria-label={`Google Play, ${t("landing.storeSoon")}`}
        title={t("landing.storeSoon")}
        className={`${base} cursor-not-allowed select-none ${soon}`}
      >
        <PlayLogo className="size-6 shrink-0 opacity-60 grayscale" />
        <span className="flex flex-col leading-none">
          <span className="text-[0.7rem] font-medium uppercase tracking-wider">{t("landing.storeSoon")}</span>
          <span className="mt-1 text-xl font-semibold tracking-tight" dir="ltr">Google Play</span>
        </span>
      </button>
    </div>
  );
}
