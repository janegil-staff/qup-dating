// apps/web/src/components/profile/ProfileCard.jsx
// The Discover card: full-bleed photos you tap through, the essentials on top, the whole profile behind
// the info button. Also used for "Preview" in the profile editor.
"use client";
/* eslint-disable @next/next/no-img-element */

import { activeRecently, presenceKey } from "@qup-dating/shared/realtime";
import { VerifiedBadge } from "./VerifiedBadge";
import { useEffect, useState } from "react";
import { GOALS, INTERESTS } from "@qup-dating/shared/profile-options";
import { LANGUAGES } from "@qup-dating/shared/languages";
import { useT } from "@/lib/i18n-client";
import { BriefcaseIcon, ChevronDownIcon, ChevronUpIcon, HeartIcon, PinIcon, RulerIcon, SpeechIcon, StarIcon, MailCheckIcon } from "./icons";

const languageName = (code) => LANGUAGES.find((l) => l.code === code)?.name ?? code;

const STAMPS = {
  like: { key: "swipe.like", cls: "start-6 -rotate-12 border-emerald-400 text-emerald-400" },
  pass: { key: "swipe.pass", cls: "end-6 rotate-12 border-rose text-rose" },
  superlike: { key: "swipe.superLike", cls: "inset-x-0 mx-auto w-fit top-auto bottom-44 -rotate-6 border-sky-400 text-sky-400" },
};

/** stamp: "like" | "pass" | "superlike" shown over the photo; stampOpacity follows the drag. */
export function ProfileCard({ person, expanded, onExpand, stamp, stampOpacity = 1, footer, onLikeItem, className = "" }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const photos = person.photos?.length ? person.photos : [null];
  useEffect(() => {
    setIndex(0);
  }, [person.id]);

  const step = (dir) => setIndex((i) => Math.min(photos.length - 1, Math.max(0, i + dir)));

  return (
    <article className={`relative h-full overflow-hidden rounded-[28px] bg-plum shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)] ${className}`}>
      {expanded ? (
        <div className="h-full overflow-y-auto overscroll-contain bg-surface">
          <div className="relative aspect-[4/5]">
            <Photo src={photos[0]} name={person.name} />
            <button
              onClick={() => onExpand(false)}
              className="absolute -bottom-6 end-5 flex size-12 items-center justify-center rounded-full bg-rose text-white shadow-lg hover:bg-rose-dark"
              aria-label={t("swipe.close")}
            >
              <ChevronDownIcon className="size-6" />
            </button>
          </div>
          <ProfileDetails person={person} onLikeItem={onLikeItem} />
          {footer}
        </div>
      ) : (
        <>
          <Photo src={photos[index]} name={person.name} />
          {/* tap zones: left third back, the rest forward */}
          {photos.length > 1 && (
            <>
              <button className="absolute inset-y-0 start-0 w-1/3 cursor-w-resize" onClick={() => step(-1)} aria-label="Previous photo" tabIndex={-1} />
              <button className="absolute inset-y-0 end-0 w-2/3 cursor-e-resize" onClick={() => step(1)} aria-label="Next photo" tabIndex={-1} />
              <div className="pointer-events-none absolute inset-x-3 top-3 flex gap-1.5">
                {photos.map((_, i) => (
                  <span key={i} className={`h-1 flex-1 rounded-full ${i === index ? "bg-white" : "bg-white/35"}`} />
                ))}
              </div>
            </>
          )}

          {person.superLikedMe && (
            <p className="pointer-events-none absolute start-4 top-7 flex items-center gap-1.5 rounded-full bg-sky-500 px-3 py-1.5 text-sm font-semibold text-white shadow-lg">
              <StarIcon className="size-4" /> {t("swipe.superLikedYou", { name: person.name })}
            </p>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/45 to-transparent px-5 pb-5 pt-28 text-white">
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="flex items-baseline gap-2.5">
                  <span className="truncate text-4xl font-bold tracking-tight">{person.name}</span>
                  <span className="text-3xl font-light">{person.age}</span>
                  <VerifiedBadge person={person} className="size-7" />
                </h2>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeRecently(person) && (
                    <Glass>
                      <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.25)]" /> {t(presenceKey(person))}
                    </Glass>
                  )}
                  {person.goal && (
                    <Glass>
                      {GOALS[person.goal]} {t(`goal.${person.goal}`)}
                    </Glass>
                  )}
                  {person.distanceKm != null && (
                    <Glass>
                      <PinIcon className="size-3.5" /> {t("profile.distanceAway", { km: person.distanceKm })}
                    </Glass>
                  )}
                </div>
                {person.interests?.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {person.interests.slice(0, 3).map((key) => (
                      <Glass key={key} subtle>
                        {INTERESTS[key]} {t(`interest.${key}`)}
                      </Glass>
                    ))}
                    {person.interests.length > 3 && <Glass subtle>+{person.interests.length - 3}</Glass>}
                  </div>
                )}
              </div>
              {onExpand && (
                <button
                  onClick={() => onExpand(true)}
                  className="pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/40 backdrop-blur-md transition hover:bg-white/30"
                  aria-label={t("swipe.viewProfile")}
                >
                  <ChevronUpIcon className="size-6" />
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {stamp && (
        <span
          style={{ opacity: stampOpacity }}
          className={`pointer-events-none absolute top-14 rounded-xl border-[5px] bg-black/10 px-3 py-1 text-4xl font-extrabold tracking-wider uppercase ${STAMPS[stamp].cls}`}
        >
          {t(STAMPS[stamp].key)}
        </span>
      )}
    </article>
  );
}

function Photo({ src, name }) {
  if (!src)
    return (
      <div className="flex h-full items-center justify-center bg-linear-to-br from-rose to-plum text-8xl font-bold text-white/90" aria-hidden>
        {name?.[0]?.toUpperCase()}
      </div>
    );
  return <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />;
}

function Glass({ children, subtle }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium backdrop-blur-md ${
        subtle ? "bg-white/15 text-white/95" : "bg-white/25 text-white"
      }`}
    >
      {children}
    </span>
  );
}

/** Everything about a person, Hinge-style: prompts as big quotes with more photos between them.
 *  onLikeItem({ about, quote }) puts a heart on each prompt and photo, to like that one thing with a comment. */
export function ProfileDetails({ person, onLikeItem }) {
  const t = useT();
  const extraPhotos = (person.photos ?? []).slice(1);
  const prompts = person.prompts ?? [];
  const blocks = [];
  const longest = Math.max(prompts.length, extraPhotos.length);
  for (let i = 0; i < longest; i++) {
    if (prompts[i]) blocks.push({ type: "prompt", ...prompts[i] });
    if (extraPhotos[i]) blocks.push({ type: "photo", src: extraPhotos[i], index: i + 1 });
  }
  const heart = (about, quote) =>
    onLikeItem && (
      <button
        type="button"
        onClick={() => onLikeItem({ about, quote })}
        aria-label={t("swipe.likeThis")}
        title={t("swipe.likeThis")}
        className="action-button absolute bottom-3 end-3 flex size-11 items-center justify-center rounded-full bg-surface text-rose shadow-lg ring-1 ring-line"
      >
        <HeartIcon className="size-5" />
      </button>
    );
  const basics = [
    person.heightCm && { icon: RulerIcon, text: `${person.heightCm} cm` },
    person.job && { icon: BriefcaseIcon, text: person.job },
    person.languages?.length && { icon: SpeechIcon, text: person.languages.map(languageName).join(", ") },
    person.emailConfirmed && { icon: MailCheckIcon, text: t("profile.emailConfirmed") },
  ].filter(Boolean);

  return (
    <div className="space-y-5 px-5 pb-6 pt-8 text-ink">
      <div>
        <h2 className="flex items-baseline gap-2.5">
          <span className="text-3xl font-bold tracking-tight">{person.name}</span>
          <span className="text-2xl font-light text-ink/70">{person.age}</span>
          <VerifiedBadge person={person} />
        </h2>
        {(person.distanceKm != null || presenceKey(person)) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink/60">
            {person.distanceKm != null && (
              <span className="flex items-center gap-1">
                <PinIcon className="size-4" /> {t("profile.distanceAway", { km: person.distanceKm })}
              </span>
            )}
            {presenceKey(person) && (
              <span className="flex items-center gap-1.5">
                <span className={`size-2 rounded-full ${activeRecently(person) ? "bg-emerald-500" : "bg-ink/30"}`} /> {t(presenceKey(person))}
              </span>
            )}
          </p>
        )}
      </div>

      {person.goal && (
        <Section label={t("profile.goal")}>
          <p className="flex items-center gap-3 text-xl font-semibold">
            <span className="text-3xl">{GOALS[person.goal]}</span> {t(`goal.${person.goal}`)}
          </p>
        </Section>
      )}

      {person.bio && (
        <Section label={t("profile.bio")}>
          <p className="whitespace-pre-line text-[17px] leading-relaxed">{person.bio}</p>
        </Section>
      )}

      {basics.length > 0 && (
        <Section label={t("profile.basics")}>
          <ul className="flex flex-wrap gap-2">
            {basics.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5 rounded-full bg-tint px-3 py-1.5 text-[15px]">
                <Icon className="size-4 text-rose" /> {text}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {blocks.map((b, i) =>
        b.type === "prompt" ? (
          <section key={`p${i}`} className={`relative rounded-3xl bg-tint px-5 py-6 ${onLikeItem ? "pb-14" : ""}`}>
            <p className="text-sm font-semibold text-rose">{t(`prompt.${b.key}`)}</p>
            <p className="mt-2 text-2xl font-semibold leading-snug tracking-tight text-pretty">{b.answer}</p>
            {heart({ prompt: b.key }, { prompt: b.key, answer: b.answer })}
          </section>
        ) : (
          <div key={`f${i}`} className="relative">
            <img src={b.src} alt="" className="aspect-[4/5] w-full rounded-3xl object-cover" />
            {heart({ photo: b.index }, { photo: b.src })}
          </div>
        )
      )}

      {person.interests?.length > 0 && (
        <Section label={t("profile.interests")}>
          <ul className="flex flex-wrap gap-2">
            {person.interests.map((key) => (
              <li key={key} className="rounded-full px-3 py-1.5 text-[15px] ring-1 ring-line">
                {INTERESTS[key]} {t(`interest.${key}`)}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Section({ label, children }) {
  return (
    <section className="rounded-3xl bg-surface px-5 py-4 ring-1 ring-line">
      <h3 className="mb-2 text-sm font-semibold text-ink/55">{label}</h3>
      {children}
    </section>
  );
}
