// apps/api/test/verification.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { VERIFY_POSE_KEYS, verifyDecisionSchema, verifySubmitSchema } from "@qup-dating/shared/schemas";
import {
  START_VALID_MS,
  canStart,
  decided,
  ownsSelfie,
  pickPose,
  reasonKey,
  reviewView,
  selfieUrl,
  signSelfieUpload,
  startExpired,
  verificationView,
  verifyFolder,
} from "../src/lib/verification.js";
import { publicProfile, privateProfile } from "../src/lib/serialize.js";

test("the selfie upload is signed as authenticated, in the user's own verify folder", () => {
  cloudinary.config({ cloud_name: "demo", api_key: "key123", api_secret: "secret456" });
  const s = signSelfieUpload(cloudinary, "u1", 1_700_000_000_000);
  assert.equal(s.type, "authenticated");
  assert.equal(s.asset_folder, verifyFolder("u1"));
  assert.match(s.public_id, /^qup-dating\/verify\/u1\/[\w-]{12}$/);
  const expected = createHash("sha1")
    .update(`asset_folder=${s.asset_folder}&public_id=${s.public_id}&timestamp=${s.timestamp}&type=authenticatedsecret456`)
    .digest("hex");
  assert.equal(s.signature, expected, "type is part of the signature, so it can't be dropped to make the selfie public");
});

test("only selfies in your own folder count", () => {
  assert.equal(ownsSelfie("u1", "qup-dating/verify/u1/abc"), true);
  assert.equal(ownsSelfie("u1", "qup-dating/verify/u2/abc"), false);
  assert.equal(ownsSelfie("u1", "qup-dating/users/u1/abc"), false, "a profile photo is not a selfie");
  assert.equal(ownsSelfie("u1", "qup-dating/verify/u1/../u2/x"), false);
  assert.equal(ownsSelfie("u1", null), false);
});

test("a new pose is never the same as the last one", () => {
  for (let i = 0; i < VERIFY_POSE_KEYS.length - 1; i++) {
    const pose = pickPose("peace", () => i);
    assert.ok(VERIFY_POSE_KEYS.includes(pose));
    assert.notEqual(pose, "peace");
  }
  assert.ok(VERIFY_POSE_KEYS.includes(pickPose(undefined)));
});

test("you can start unless you're waiting or already verified, and the pose runs out after an hour", () => {
  assert.equal(canStart(undefined), true);
  assert.equal(canStart({ status: "none" }), true);
  assert.equal(canStart({ status: "rejected" }), true);
  assert.equal(canStart({ status: "pending" }), false);
  assert.equal(canStart({ status: "approved" }), false);

  const now = 1_700_000_000_000;
  assert.equal(startExpired({ pose: "peace", startedAt: new Date(now - 1000) }, now), false);
  assert.equal(startExpired({ pose: "peace", startedAt: new Date(now - START_VALID_MS - 1) }, now), true);
  assert.equal(startExpired({ startedAt: new Date(now) }, now), true, "no pose handed out");
});

test("you see your status, the pose while waiting and the reason when turned down — never the selfie", () => {
  assert.deepEqual(verificationView(undefined), { status: "none", pose: null, reason: null });
  assert.deepEqual(verificationView({ status: "pending", pose: "fist", selfie: { publicId: "x" } }), { status: "pending", pose: "fist", reason: null });
  assert.deepEqual(verificationView({ status: "rejected", pose: "fist", reason: "face" }), { status: "rejected", pose: null, reason: "face" });
  assert.deepEqual(verificationView({ status: "approved", pose: "fist" }), { status: "approved", pose: null, reason: null });
});

test("others only see whether you're verified", () => {
  const user = { _id: "u1", name: "A", birthDate: new Date("1995-01-01"), photos: [], email: "a@b.c", verification: { status: "approved", pose: "fist" } };
  const pub = publicProfile(user);
  assert.equal(pub.verified, true);
  assert.equal("verification" in pub, false);
  assert.equal(publicProfile({ ...user, verification: { status: "pending" } }).verified, false);
  assert.equal(publicProfile({ ...user, verification: undefined }).verified, false);
  assert.equal(privateProfile(user).verification.status, "approved");
});

test("selfie links are signed; seed data uses its plain url", () => {
  cloudinary.config({ cloud_name: "demo", api_key: "key123", api_secret: "secret456" });
  const url = selfieUrl(cloudinary, { publicId: "qup-dating/verify/u1/abc", version: 3 });
  assert.match(url, /^https:\/\/res\.cloudinary\.com\/demo\/image\/authenticated\/s--[\w-]{8}--\//);
  assert.equal(selfieUrl(cloudinary, { url: "https://x/y.jpg" }), "https://x/y.jpg");
  assert.equal(selfieUrl(cloudinary, undefined), null);
});

test("the review shows the pose, the selfie and the profile photos", () => {
  const r = reviewView(
    { _id: "u1", name: "Nora", birthDate: new Date("1990-05-05"), photos: [{ url: "p1" }, "p2"], verification: { pose: "wave", selfie: { url: "s" }, submittedAt: new Date(5) } },
    (s) => s.url
  );
  assert.equal(r.id, "u1");
  assert.equal(r.pose, "wave");
  assert.equal(r.selfie, "s");
  assert.deepEqual(r.photos, ["p1", "p2"]);
  assert.equal(typeof r.age, "number");
});

test("a decision drops the selfie and keeps the reason only when turned down", () => {
  const v = { status: "pending", pose: "wave", selfie: { publicId: "x" }, submittedAt: new Date(1) };
  const ok = decided(v, { action: "approve" }, "admin1", new Date(2));
  assert.equal(ok.status, "approved");
  assert.equal(ok.reason, null);
  assert.equal("selfie" in ok, false);
  const no = decided(v, { action: "reject", reason: "pose" }, "admin1");
  assert.equal(no.status, "rejected");
  assert.equal(no.reason, "pose");
  assert.equal(reasonKey("pose"), "verify.reasonPose");
});

test("schemas: a rejection needs a reason, a submit only a public id", () => {
  assert.equal(verifyDecisionSchema.safeParse({ action: "approve" }).success, true);
  assert.equal(verifyDecisionSchema.safeParse({ action: "reject" }).success, false);
  assert.equal(verifyDecisionSchema.safeParse({ action: "reject", reason: "match" }).success, true);
  assert.equal(verifyDecisionSchema.safeParse({ action: "reject", reason: "ugly" }).success, false);
  assert.equal(verifySubmitSchema.safeParse({ publicId: "qup-dating/verify/u1/a" }).success, true);
  assert.equal(verifySubmitSchema.safeParse({ publicId: "x", status: "approved" }).success, false, "can't approve yourself");
});
