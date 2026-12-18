// apps/api/test/accountSettings.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { changeEmailSchema, changePasswordSchema, pauseSchema } from "@qup-dating/shared/schemas";
import { buildExport, exportFilename } from "../src/lib/dataExport.js";
import { privateProfile } from "../src/lib/serialize.js";

test("settings forms: a new password needs 8 characters, a new email must be valid, pause is on or off", () => {
  assert.ok(changePasswordSchema.safeParse({ currentPassword: "old-secret", newPassword: "new-secret" }).success);
  assert.ok(changePasswordSchema.safeParse({ newPassword: "new-secret" }).success); // Google/Apple accounts setting their first
  assert.equal(changePasswordSchema.safeParse({ newPassword: "short" }).error.issues[0].message, "errors.passwordShort");
  assert.equal(changeEmailSchema.parse({ email: "  Jan@Example.COM " }).email, "jan@example.com");
  assert.equal(changeEmailSchema.safeParse({ email: "nope" }).error.issues[0].message, "errors.invalidEmail");
  assert.ok(pauseSchema.safeParse({ paused: true }).success);
  assert.ok(!pauseSchema.safeParse({ paused: "yes" }).success);
});

test("the apps learn whether the profile is paused", () => {
  const base = { _id: "a".repeat(24), name: "Jan", email: "jan@example.com", birthDate: new Date("1983-03-14"), photos: [] };
  assert.equal(privateProfile({ ...base, paused: true }).paused, true);
  assert.equal(privateProfile(base).paused, false);
});

test("the data export has the account, profile, likes, matches with messages, blocks and reports", () => {
  const me = "a".repeat(24);
  const sofie = "b".repeat(24);
  const gone = "c".repeat(24);
  const user = {
    _id: me, name: "Jan", email: "jan@example.com", birthDate: new Date("1983-03-14"), createdAt: new Date("2026-12-01"),
    locale: "nb", appleId: "x", passwordSet: true, photos: [{ url: "https://img/1.jpg" }, "https://img/2.jpg"],
    prompts: [{ key: "perfectSunday", answer: "Ski" }], interests: ["skiing"], location: { coordinates: [10.75, 59.91] },
    place: { name: "Oslo", country: "Norway" }, ageMin: 30, ageMax: 45, maxDistanceKm: 50, passwordHash: "never-exported",
  };
  const data = buildExport(
    {
      user,
      likesSent: [{ to: sofie, action: "like", comment: "Hei!", updatedAt: new Date("2026-12-10") }],
      likesReceived: [{ from: gone, action: "superlike", updatedAt: new Date("2026-12-11") }],
      matches: [{ _id: "m1", users: [me, sofie], createdAt: new Date("2026-12-10") }],
      messages: [
        { match: "m1", from: sofie, text: "Hei du", createdAt: new Date("2026-12-10T10:01:00Z") },
        { match: "m1", from: me, text: "Hei!", createdAt: new Date("2026-12-10T10:00:00Z") },
        { match: "m1", from: me, kind: "gif", media: { url: "https://gif/1.gif" }, createdAt: new Date("2026-12-10T10:02:00Z") },
      ],
      blocks: [{ to: gone, createdAt: new Date("2026-12-12") }],
      reports: [{ about: gone, reason: "spam", status: "open", createdAt: new Date("2026-12-12") }],
      names: new Map([[sofie, "Sofie"]]),
    },
    new Date("2026-12-17T23:00:00Z")
  );
  assert.equal(data.account.email, "jan@example.com");
  assert.equal(data.account.birthDate, "1983-03-14");
  assert.deepEqual(data.account.signInWith, ["password", "Apple"]);
  assert.deepEqual(data.profile.photos, ["https://img/1.jpg", "https://img/2.jpg"]);
  assert.equal(data.profile.place, "Oslo, Norway");
  assert.deepEqual(data.likesSent, [{ to: "Sofie", action: "like", comment: "Hei!", at: "2026-12-10T00:00:00.000Z" }]);
  assert.equal(data.likesReceived[0].from, "Deleted account");
  assert.equal(data.matches[0].with, "Sofie");
  assert.deepEqual(data.matches[0].messages.map((m) => m.from), ["you", "Sofie", "you"]); // oldest first
  assert.equal(data.matches[0].messages[2].gif, "https://gif/1.gif");
  assert.equal(data.reportsSent[0].reason, "spam");
  assert.ok(!JSON.stringify(data).includes("never-exported"));
  assert.equal(exportFilename(new Date("2026-12-17T23:00:00Z")), "qup-dating-data-2026-12-17.json");
});

test("notification switches: every kind is on until turned off; verification pushes always go", async () => {
  const { wantsPush } = await import("../src/lib/chat.js");
  assert.equal(wantsPush({}, "messages"), true);
  assert.equal(wantsPush({ notify: { messages: false } }, "messages"), false);
  assert.equal(wantsPush({ notify: { messages: false } }, "matches"), true);
  assert.equal(wantsPush({ notify: { messages: false, matches: false, likes: false } }, undefined), true);
});

test("hiding activity: others get no lastActiveAt, the person still sees their own switches", async () => {
  const { publicProfile } = await import("../src/lib/serialize.js");
  const { settingsSchema } = await import("@qup-dating/shared/schemas");
  const base = { _id: "a".repeat(24), name: "Jan", email: "jan@example.com", birthDate: new Date("1983-03-14"), photos: [], lastActiveAt: new Date("2026-12-17T20:00:00Z") };
  assert.equal(publicProfile(base).lastActiveAt.toISOString(), "2026-12-17T20:00:00.000Z");
  assert.equal(publicProfile({ ...base, showActive: false }).lastActiveAt, null);
  const mine = privateProfile({ ...base, showActive: false, notify: { likes: false } });
  assert.equal(mine.showActive, false);
  assert.deepEqual(mine.notify, { messages: true, matches: true, likes: false });
  assert.ok(settingsSchema.safeParse({ notify: { likes: false } }).success);
  assert.ok(settingsSchema.safeParse({ showActive: true }).success);
  assert.ok(!settingsSchema.safeParse({ notify: { likes: "no" } }).success);
});

test("the guided setup: new accounts start not onboarded, older ones count as done, and it can only be finished", async () => {
  const { settingsSchema } = await import("@qup-dating/shared/schemas");
  const base = { _id: "a".repeat(24), name: "Jan", email: "jan@example.com", birthDate: new Date("1983-03-14"), photos: [] };
  assert.equal(privateProfile({ ...base, onboarded: false }).onboarded, false);
  assert.equal(privateProfile(base).onboarded, true);
  assert.ok(settingsSchema.safeParse({ onboarded: true }).success);
  assert.ok(!settingsSchema.safeParse({ onboarded: false }).success);
});
