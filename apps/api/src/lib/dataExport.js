// apps/api/src/lib/dataExport.js
// "Download my data": everything we have about someone, as readable JSON (the right of access and data
// portability in the privacy policy). Other people appear by first name only. No database here, so it's easy to test.

const iso = (d) => (d ? new Date(d).toISOString() : null);
const idOf = (x) => String(x?._id ?? x);

/**
 * user: the full user document. likesSent/likesReceived, blocks: their documents. matches: { _id, users,
 * createdAt, endedAt }. messages: every message in those matches. reports: the ones they sent.
 * names: Map of user id → first name, for the other people.
 */
export function buildExport({ user, likesSent = [], likesReceived = [], matches = [], messages = [], blocks = [], reports = [], names = new Map() }, now = new Date()) {
  const me = idOf(user);
  const nameOf = (id) => names.get(idOf(id)) ?? "Deleted account";
  return {
    about: "Your data from Qup Dating (Qup DA), as JSON. It contains your messages: keep it somewhere safe.",
    exportedAt: iso(now),
    account: {
      name: user.name,
      email: user.email,
      emailConfirmed: user.emailVerified !== false,
      birthDate: user.birthDate ? iso(user.birthDate).slice(0, 10) : null,
      createdAt: iso(user.createdAt),
      lastActiveAt: iso(user.lastActiveAt),
      language: user.locale ?? null,
      signInWith: [user.passwordSet !== false && "password", user.googleId && "Google", user.appleId && "Apple"].filter(Boolean),
      paused: Boolean(user.paused),
      verified: user.verification?.status === "approved",
    },
    profile: {
      bio: user.bio ?? "",
      gender: user.gender ?? null,
      showMe: user.interestedIn ?? [],
      ageRange: [user.ageMin, user.ageMax],
      maxDistanceKm: user.maxDistanceKm,
      worldwide: Boolean(user.worldwide),
      place: user.place ? `${user.place.name}, ${user.place.country}` : null,
      // Rounded to about 1 km when stored; [longitude, latitude]
      location: user.location?.coordinates?.length ? user.location.coordinates : null,
      photos: (user.photos ?? []).map((p) => (typeof p === "string" ? p : p.url)),
      prompts: (user.prompts ?? []).map(({ key, answer }) => ({ question: key, answer })),
      interests: user.interests ?? [],
      goal: user.goal ?? null,
      heightCm: user.heightCm ?? null,
      job: user.job ?? "",
      languages: user.languages ?? [],
    },
    likesSent: likesSent.map((l) => ({ to: nameOf(l.to), action: l.action, comment: l.comment ?? null, at: iso(l.updatedAt ?? l.createdAt) })),
    likesReceived: likesReceived.map((l) => ({ from: nameOf(l.from), action: l.action, comment: l.comment ?? null, at: iso(l.updatedAt ?? l.createdAt) })),
    matches: matches.map((m) => {
      const other = (m.users ?? []).map(idOf).find((u) => u !== me);
      return {
        with: nameOf(other),
        matchedAt: iso(m.createdAt),
        endedAt: iso(m.endedAt),
        messages: messages
          .filter((x) => idOf(x.match) === idOf(m._id))
          .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
          .map((x) => ({
            from: idOf(x.from) === me ? "you" : nameOf(x.from),
            at: iso(x.createdAt),
            ...(x.text ? { text: x.text } : {}),
            ...(x.media?.url ? { [x.kind === "gif" ? "gif" : "photo"]: x.media.url } : {}),
            ...(x.deletedAt ? { deleted: true } : {}),
          })),
      };
    }),
    blocked: blocks.map((b) => ({ who: nameOf(b.to), at: iso(b.createdAt) })),
    reportsSent: reports.map((r) => ({ about: nameOf(r.about), reason: r.reason, details: r.details ?? null, at: iso(r.createdAt), status: r.status })),
  };
}

export const exportFilename = (now = new Date()) => `qup-dating-data-${iso(now).slice(0, 10)}.json`;
