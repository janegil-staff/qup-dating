// apps/api/test/unread.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { unreadFor } from "../src/lib/chat.js";

const ME = "me";
const at = (min) => new Date(Date.UTC(2026, 11, 18, 12, min));

// Fake Match.find(...).lean() and Message.countDocuments, with messages per match
function fakeModels(matches, messages) {
  const queries = [];
  return {
    queries,
    Match: { find: (q) => ({ lean: async () => (queries.push(q), matches) }) },
    Message: {
      countDocuments: async ({ match, createdAt, deletedAt }) =>
        messages.filter((m) => m.match === match && m.from !== ME && m.createdAt > createdAt.$gt && (deletedAt !== null || !m.deletedAt)).length,
    },
  };
}

test("counts messages from others after you last read each chat, and the chats they're in", async () => {
  const matches = [
    { _id: "a", lastReadAt: { me: at(10) }, lastMessage: { from: "anna", createdAt: at(30) } }, // 2 new
    { _id: "b", lastReadAt: { me: at(40) }, lastMessage: { from: "bo", createdAt: at(30) } }, // read after it
    { _id: "c", lastMessage: { from: "cleo", createdAt: at(5) } }, // never opened
  ];
  const messages = [
    { match: "a", from: "anna", createdAt: at(5) },
    { match: "a", from: "anna", createdAt: at(20) },
    { match: "a", from: "anna", createdAt: at(30) },
    { match: "b", from: "bo", createdAt: at(30) },
    { match: "c", from: "cleo", createdAt: at(5) },
  ];
  const models = fakeModels(matches, messages);
  assert.deepEqual(await unreadFor(ME, models), { messages: 3, chats: 2 });

  // Only active chats whose last message is from the other person are looked at
  assert.deepEqual(models.queries[0], { users: ME, endedAt: null, "lastMessage.createdAt": { $ne: null }, "lastMessage.from": { $ne: ME } });
});

test("nothing unread gives zero", async () => {
  assert.deepEqual(await unreadFor(ME, fakeModels([], [])), { messages: 0, chats: 0 });
});

test("a message its sender deleted no longer counts as unread", async () => {
  const matches = [{ _id: "a", lastReadAt: { me: at(10) }, lastMessage: { from: "anna", createdAt: at(30) } }];
  const messages = [
    { match: "a", from: "anna", createdAt: at(20) },
    { match: "a", from: "anna", createdAt: at(30), deletedAt: at(31) },
  ];
  assert.deepEqual(await unreadFor(ME, fakeModels(matches, messages)), { messages: 1, chats: 1 });
  messages[0].deletedAt = at(32);
  assert.deepEqual(await unreadFor(ME, fakeModels(matches, messages)), { messages: 0, chats: 0 });
});
