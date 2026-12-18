// apps/web/src/app/(app)/onboarding/page.jsx
// The guided first setup after sign-up: photos, interests, what you're looking for and one prompt, then into
// Discover. Every step saves as you go and can be skipped; "Do this later" skips the rest. Shown once.
"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GOAL_KEYS, GOALS, INTEREST_KEYS, INTERESTS, MAX_INTERESTS, PROMPT_MAX_LENGTH, PROMPTS } from "@qup-dating/shared/profile-options";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { PhotoGrid } from "@/components/PhotoGrid";

const STEPS = ["photos", "interests", "goal", "prompt"];
const MIN_INTERESTS = 3;

export default function Onboarding() {
  const t = useT();
  const router = useRouter();
  const { me, setMe } = useMe();
  const [step, setStep] = useState(0); // 0–3 the steps, 4 done
  const [interests, setInterests] = useState(me.interests ?? []);
  const [goal, setGoal] = useState(me.goal ?? null);
  const [prompt, setPrompt] = useState(me.prompts?.[0] ?? { key: PROMPTS[0], answer: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    setBusy(true);
    try {
      setMe((await api.updateSettings({ onboarded: true })).user);
    } catch {}
    router.replace("/discover");
  };

  // Save what this step changed, then go on
  const next = async (patch) => {
    setError("");
    if (patch) {
      setBusy(true);
      try {
        setMe((await api.updateProfile(patch)).user);
      } catch (err) {
        setError(t(errorKey(err)));
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    setStep((s) => s + 1);
  };

  const name = STEPS[step];
  const actions = {
    photos: { ready: me.photos?.length > 0, patch: null },
    interests: { ready: interests.length >= MIN_INTERESTS, patch: { interests } },
    goal: { ready: Boolean(goal), patch: { goal } },
    prompt: { ready: prompt.answer.trim().length > 0, patch: { prompts: [{ key: prompt.key, answer: prompt.answer.trim() }, ...(me.prompts ?? []).slice(1)] } },
  }[name];

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pb-8 pt-6">
      {step < STEPS.length && (
        <header className="space-y-4">
          <div className="flex items-center justify-between">
            {step > 0 ? (
              <button type="button" onClick={() => setStep(step - 1)} className="rounded-full px-2 py-1 text-sm font-medium text-muted hover:bg-tint hover:text-ink">
                <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
                  ←
                </span>{" "}
                {t("setup.back")}
              </button>
            ) : (
              <span className="font-extrabold text-brand-600">♥ Qup</span>
            )}
            <button type="button" onClick={finish} className="rounded-full px-3 py-1 text-sm font-medium text-muted hover:bg-tint hover:text-ink">
              {t("setup.later")}
            </button>
          </div>
          <div>
            <p className="text-sm font-medium text-muted">{t("setup.step", { n: step + 1, total: STEPS.length })}</p>
            <div className="mt-2 flex gap-1.5" aria-hidden="true">
              {STEPS.map((s, i) => (
                <span key={s} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? "bg-rose" : "bg-line"}`} />
              ))}
            </div>
          </div>
        </header>
      )}

      <main className="flex flex-1 flex-col">
        {name === "photos" && (
          <Step title={t("setup.photosTitle")} text={t("setup.photosText")}>
            <PhotoGrid me={me} setMe={setMe} />
          </Step>
        )}

        {name === "interests" && (
          <Step title={t("setup.interestsTitle")} text={t("setup.interestsText")} aside={`${interests.length}/${MAX_INTERESTS}`}>
            <div className="flex flex-wrap gap-2">
              {INTEREST_KEYS.map((key) => {
                const on = interests.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    disabled={!on && interests.length >= MAX_INTERESTS}
                    onClick={() => setInterests(on ? interests.filter((k) => k !== key) : [...interests, key])}
                    className={`rounded-full px-4 py-2.5 text-sm font-medium ring-1 transition ${
                      on ? "bg-rose text-white ring-rose" : "bg-surface text-ink ring-line hover:ring-rose/50 disabled:opacity-40 disabled:hover:ring-line"
                    }`}
                  >
                    {INTERESTS[key]} {t(`interest.${key}`)}
                  </button>
                );
              })}
            </div>
          </Step>
        )}

        {name === "goal" && (
          <Step title={t("setup.goalTitle")} text={t("setup.goalText")}>
            <div role="radiogroup" aria-label={t("setup.goalTitle")} className="grid gap-2.5">
              {GOAL_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={goal === key}
                  onClick={() => setGoal(key)}
                  className={`flex items-center gap-4 rounded-2xl px-5 py-4 text-start text-lg font-medium ring-1 transition ${
                    goal === key ? "bg-tint text-ink ring-2 ring-rose" : "bg-surface text-ink ring-line hover:ring-rose/50"
                  }`}
                >
                  <span className="text-3xl" aria-hidden="true">
                    {GOALS[key]}
                  </span>
                  {t(`goal.${key}`)}
                </button>
              ))}
            </div>
          </Step>
        )}

        {name === "prompt" && (
          <Step title={t("setup.promptTitle")} text={t("setup.promptText")}>
            <div role="radiogroup" aria-label={t("profile.choosePrompt")} className="flex flex-wrap gap-2">
              {PROMPTS.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={prompt.key === key}
                  onClick={() => setPrompt((p) => ({ ...p, key }))}
                  className={`rounded-full px-3.5 py-2 text-sm font-medium ring-1 transition ${
                    prompt.key === key ? "bg-rose text-white ring-rose" : "bg-surface text-ink ring-line hover:ring-rose/50"
                  }`}
                >
                  {t(`prompt.${key}`)}
                </button>
              ))}
            </div>
            <label className="mt-5 block rounded-3xl bg-surface p-5 ring-1 ring-line focus-within:ring-2 focus-within:ring-rose/60">
              <span className="block text-sm font-semibold text-rose">{t(`prompt.${prompt.key}`)}</span>
              <textarea
                value={prompt.answer}
                onChange={(e) => setPrompt((p) => ({ ...p, answer: e.target.value }))}
                maxLength={PROMPT_MAX_LENGTH}
                rows={3}
                placeholder={t("profile.answerPlaceholder")}
                className="mt-2 w-full resize-none bg-transparent text-xl font-medium text-ink outline-none placeholder:font-normal placeholder:text-muted"
              />
              <span className="block text-end text-xs text-muted">
                {prompt.answer.length}/{PROMPT_MAX_LENGTH}
              </span>
            </label>
          </Step>
        )}

        {step === STEPS.length && (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className="relative">
              {me.photos?.[0] ? (
                <img src={me.photos[0]} alt="" className="size-36 rounded-full object-cover shadow-xl ring-4 ring-surface" />
              ) : (
                <span className="flex size-36 items-center justify-center rounded-full bg-tint text-6xl">♥</span>
              )}
              <span className="absolute -bottom-1 end-1 flex size-11 items-center justify-center rounded-full bg-rose text-xl text-white ring-4 ring-canvas" aria-hidden="true">
                ✓
              </span>
            </div>
            <h1 className="mt-8 text-4xl font-bold tracking-tight text-ink">{t("setup.doneTitle", { name: me.name })}</h1>
            <p className="mt-3 max-w-sm text-lg text-ink-soft">{t("setup.doneText")}</p>
            <button
              type="button"
              onClick={finish}
              disabled={busy}
              autoFocus
              className="mt-10 w-full max-w-sm rounded-full bg-linear-to-r from-[#ff4f86] to-rose py-4 text-lg font-semibold text-white shadow-[0_12px_30px_-10px_rgba(236,28,92,0.7)] transition hover:to-rose-dark disabled:opacity-60"
            >
              {t("setup.start")}
            </button>
          </div>
        )}
      </main>

      {step < STEPS.length && (
        <footer className="sticky bottom-0 -mx-5 mt-6 space-y-2 bg-canvas/95 px-5 pb-2 pt-3 backdrop-blur">
          {error && (
            <p role="alert" className="text-center text-sm font-medium text-error-ink">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => next(actions.ready ? actions.patch : null)}
            disabled={busy || !actions.ready}
            className="w-full rounded-full bg-linear-to-r from-[#ff4f86] to-rose py-4 text-lg font-semibold text-white shadow-[0_12px_30px_-10px_rgba(236,28,92,0.7)] transition hover:to-rose-dark disabled:opacity-45 disabled:shadow-none"
          >
            {t("setup.continue")}
          </button>
          <button type="button" onClick={() => next(null)} className="w-full rounded-full py-2.5 text-sm font-medium text-muted hover:text-ink">
            {t("setup.skip")}
          </button>
        </footer>
      )}
    </div>
  );
}

function Step({ title, text, aside, children }) {
  return (
    <section className="pt-8">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
        {aside && <span className="shrink-0 pb-1 text-sm font-semibold tabular-nums text-muted">{aside}</span>}
      </div>
      <p className="mt-2 text-ink-soft">{text}</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}
