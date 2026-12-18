// apps/api/test/chatMedia.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { v2 as cloudinary } from "cloudinary";
import { messageSchema, reactionSchema, REACTIONS } from "@qup-dating/shared/schemas";
import { createApp } from "../src/app.js";
import { canDelete, chatFolder, erased, isKlipyUrl, klipyCustomerId, klipySearch, ownsChatPhoto, parseKlipy, reactionsFor, signChatUpload } from "../src/lib/chatMedia.js";

const MATCH = "m".repeat(24);
const ME = "a".repeat(24);

test("a message is exactly one of text, GIF or photo", () => {
  const gif = { url: "https://static.klipy.com/a.gif", width: 200, height: 150 };
  assert.ok(messageSchema.safeParse({ text: "Hei!" }).success);
  assert.ok(messageSchema.safeParse({ gif }).success);
  assert.ok(messageSchema.safeParse({ photo: `${chatFolder(MATCH)}/${ME}-abc` }).success);
  assert.equal(messageSchema.safeParse({}).error.issues[0].message, "errors.required");
  assert.equal(messageSchema.safeParse({ text: "   " }).error.issues[0].message, "errors.required");
  assert.ok(!messageSchema.safeParse({ text: "hi", gif }).success);
  assert.ok(reactionSchema.safeParse({ emoji: "🔥" }).success);
  assert.ok(reactionSchema.safeParse({ emoji: null }).success);
  assert.ok(!reactionSchema.safeParse({ emoji: "🍆" }).success);
  assert.equal(REACTIONS.length, 6);
});

test("chat photos go to the chat's folder with the sender in the name, and only the sender can send them", () => {
  cloudinary.config({ cloud_name: "demo", api_key: "key123", api_secret: "secret456" });
  const s = signChatUpload(cloudinary, MATCH, ME, 1_700_000_000_000);
  assert.equal(s.asset_folder, `qup-dating/chats/${MATCH}`);
  assert.match(s.public_id, new RegExp(`^qup-dating/chats/${MATCH}/${ME}-[\\w-]{12}$`));
  assert.ok(ownsChatPhoto(MATCH, ME, s.public_id));
  assert.equal(ownsChatPhoto(MATCH, "b".repeat(24), s.public_id), false, "someone else's upload");
  assert.equal(ownsChatPhoto("n".repeat(24), ME, s.public_id), false, "another chat");
  assert.equal(ownsChatPhoto(MATCH, ME, `qup-dating/chats/${MATCH}/${ME}-../x`), false);
  assert.equal(ownsChatPhoto(MATCH, ME, `qup-dating/users/${ME}/abc`), false);
});

test("only KLIPY GIFs are accepted", () => {
  assert.ok(isKlipyUrl("https://static.klipy.com/ii/abc/1.gif"));
  assert.ok(isKlipyUrl("https://klipy.com/a.gif"));
  assert.equal(isKlipyUrl("http://static.klipy.com/a.gif"), false);
  assert.equal(isKlipyUrl("https://klipy.com.evil.example/a.gif"), false);
  assert.equal(isKlipyUrl("https://evil.example/klipy.com/a.gif"), false);
  assert.equal(isKlipyUrl("not a url"), false);
});

const klipyResponse = {
  result: true,
  data: {
    data: [
      {
        id: 1,
        slug: "happy-cat",
        type: "gif",
        file: {
          md: { gif: { url: "https://static.klipy.com/md.gif", width: 320, height: 240 } },
          sm: { webp: { url: "https://static.klipy.com/sm.webp", width: "160", height: "120" } },
        },
      },
      { type: "ad", file: {} },
      { slug: "elsewhere", type: "gif", file: { md: { gif: { url: "https://evil.example/x.gif", width: 1, height: 1 } } } },
      { slug: "no-file", type: "gif" },
    ],
    has_next: true,
  },
};

test("parseKlipy keeps real GIFs with a small preview, and drops ads and foreign links", () => {
  assert.deepEqual(parseKlipy(klipyResponse), [
    { id: "happy-cat", preview: { url: "https://static.klipy.com/sm.webp", width: 160, height: 120 }, gif: { url: "https://static.klipy.com/md.gif", width: 320, height: 240 } },
  ]);
  assert.deepEqual(parseKlipy({}), []);
});

test("klipySearch asks for search or trending with the user's language", async () => {
  const urls = [];
  const fetchImpl = async (url) => (urls.push(url), { ok: true, json: async () => klipyResponse });
  const r = await klipySearch({ apiKey: "k1", q: "cat", locale: "nb", customerId: ME, fetchImpl });
  assert.equal(r.gifs.length, 1);
  assert.equal(r.hasNext, true);
  assert.match(urls[0], /^https:\/\/api\.klipy\.com\/api\/v1\/k1\/gifs\/search\?/);
  assert.match(urls[0], /q=cat/);
  assert.match(urls[0], /locale=nb/);
  assert.match(urls[0], new RegExp(`customer_id=${ME}`));
  await klipySearch({ apiKey: "k1", q: "", customerId: ME, fetchImpl });
  assert.match(urls[1], /\/gifs\/trending\?/);
  await assert.rejects(klipySearch({ apiKey: "k1", q: "x", customerId: ME, fetchImpl: async () => ({ ok: false, status: 401 }) }));
});

test("reactions are shown from each person's side", () => {
  const reactions = [{ user: ME, emoji: "❤️" }, { user: "b".repeat(24), emoji: "😂" }];
  assert.deepEqual(reactionsFor(reactions, ME), [{ emoji: "❤️", mine: true }, { emoji: "😂", mine: false }]);
  assert.deepEqual(reactionsFor(undefined, ME), []);
});

let server;
let base;
before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

test("GIF search, photo signing and reactions need a session", async () => {
  for (const [method, path] of [["GET", "/gifs?q=cat"], ["POST", `/matches/${MATCH}/photo-sign`], ["POST", `/matches/${MATCH}/messages/${"x".repeat(24)}/reaction`]]) {
    assert.equal((await fetch(`${base}${path}`, { method })).status, 401, path);
  }
});

test("KLIPY gets a stable code per person that doesn't reveal the account", () => {
  const a = klipyCustomerId("64b7f0c2a1b2c3d4e5f60718", "secret-1");
  assert.equal(a, klipyCustomerId("64b7f0c2a1b2c3d4e5f60718", "secret-1"), "the same person, the same code");
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.equal(a.includes("64b7f0c2"), false, "the account ID isn't in it");
  assert.notEqual(a, klipyCustomerId("64b7f0c2a1b2c3d4e5f60719", "secret-1"), "another person, another code");
  assert.notEqual(a, klipyCustomerId("64b7f0c2a1b2c3d4e5f60718", "secret-2"), "can't be worked out without the secret");
});

test("only the sender can delete a message, once, and never a video call's line", () => {
  const msg = { from: "ann", kind: "text" };
  assert.equal(canDelete(msg, "ann"), true);
  assert.equal(canDelete(msg, "bo"), false);
  assert.equal(canDelete({ ...msg, kind: "photo" }, "ann"), true);
  assert.equal(canDelete({ ...msg, kind: "call" }, "ann"), false);
  assert.equal(canDelete({ ...msg, deletedAt: new Date() }, "ann"), false);
  assert.equal(canDelete(null, "ann"), false);
});

test("a deleted message keeps nothing of what was sent", () => {
  const e = erased();
  assert.deepEqual(e, { text: "", media: undefined, quote: undefined, reactions: [] });
  assert.notEqual(erased().reactions, e.reactions); // a fresh array each time
});

test("deleting a message needs a session", async () => {
  const res = await fetch(`${base}/matches/abc/messages/def`, { method: "DELETE" });
  assert.equal(res.status, 401);
});
