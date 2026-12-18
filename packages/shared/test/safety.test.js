// packages/shared/test/safety.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { EARLY_MESSAGES, NEW_CHAT, scamSignals, scamWarnings, shareTip } from "../src/safety.js";

test("spots the early-scam signals", () => {
  assert.deepEqual(scamSignals("Can you send me 200 USD for the ticket?"), ["money"]);
  assert.deepEqual(scamSignals("I make good money trading bitcoin"), ["money"]);
  assert.deepEqual(scamSignals("Kan du vippse meg 500 kr?"), ["money"]);
  assert.deepEqual(scamSignals("Buy me an iTunes card"), ["money"]);
  assert.deepEqual(scamSignals("Let's talk on WhatsApp instead"), ["offApp"]);
  assert.deepEqual(scamSignals("add me on telegram"), ["offApp"]);
  assert.deepEqual(scamSignals("call me +47 912 34 567"), ["contact"]);
  assert.deepEqual(scamSignals("look at www.cheap-pills.xyz"), ["contact"]);
  assert.deepEqual(scamSignals("https://example.com/x"), ["contact"]);
  assert.deepEqual(scamSignals("WhatsApp me: +44 7700 900123"), ["offApp", "contact"]);
});

test("ordinary chat isn't flagged", () => {
  for (const text of ["Hi! How was your weekend?", "I'm 34 and live in Oslo", "Coffee at 3?", "We met in 2019", "Sunday at 10:30 works", "I love signal processing", "", null]) {
    assert.deepEqual(scamSignals(text), [], String(text));
  }
});

test("warnings: the other person's messages, early, the most serious kind, each kind once", () => {
  const msgs = [
    { id: "1", mine: false, text: "hi!" },
    { id: "2", mine: true, text: "my whatsapp is +47 912 34 567" }, // mine: never warned
    { id: "3", mine: false, text: "add me on WhatsApp" },
    { id: "4", mine: false, text: "telegram is better" }, // offApp already warned
    { id: "5", mine: false, text: "send 300 euros on whatsapp" }, // money is new
    { id: "6", mine: false, kind: "call", text: "" },
  ];
  assert.deepEqual([...scamWarnings(msgs)], [["3", "offApp"], ["5", "money"]]);

  const late = Array.from({ length: EARLY_MESSAGES }, (_, i) => ({ id: `x${i}`, mine: false, text: "hello" }));
  assert.equal(scamWarnings([...late, { id: "late", mine: false, text: "send money" }]).size, 0, "long chats are past the risky start");
});

test("the sender tip: only in new chats, for numbers, links and other apps", () => {
  assert.equal(shareTip("my number is 912 34 567", []), true);
  assert.equal(shareTip("text me on snap", []), true);
  assert.equal(shareTip("send money", []), false, "that's not the sender's risk");
  assert.equal(shareTip("my number is 912 34 567", Array(NEW_CHAT).fill({})), false);
});
