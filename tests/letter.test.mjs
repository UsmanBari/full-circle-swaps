import test from "node:test";
import assert from "node:assert/strict";
import { findLoops } from "../src/js/loop.js";
import { writeLetter, answerLetter, checkLetter, packLetter, unpackLetter, parseLetter, nextStop, letterId } from "../src/js/letter.js";
import { parseCard, readCard, isSite } from "../src/js/card.js";
import { demoCards, siteOf as S } from "./helpers.mjs";

const { cards, keys } = await demoCards();
const fresh = () => writeLetter(findLoops({ cards, start: S("zara") })[0], cards);
const say = (letter, slug, answer = "yes", key = slug) => answerLetter(letter, { site: S(slug), answer, privateKey: keys[S(key)] });

test("the loop closes only after every person's own yes", async () => {
  let letter = fresh();
  for (const [slug, state] of [["zara", "open"], ["bilal", "open"], ["mei", "closed"]]) {
    letter = await say(letter, slug);
    assert.equal((await checkLetter(letter, cards)).state, state);
  }
});

test("one no stops the loop", async () => {
  const letter = await say(await say(fresh(), "zara"), "bilal", "no");
  assert.equal((await checkLetter(letter, cards)).state, "stopped");
});

test("nobody can say yes for somebody else", async () => {
  let letter = await say(await say(fresh(), "zara"), "bilal");
  letter = await say(letter, "mei", "yes", "zara");
  const check = await checkLetter(letter, cards);
  assert.equal(check.state, "broken");
  assert.equal(check.people[2].answer, null);
});

test("a yes does not fit a changed letter", async () => {
  const letter = await say(await say(await say(fresh(), "zara"), "bilal"), "mei");
  const changed = structuredClone(letter);
  changed.hands[0].give.title = "a used pencil";
  assert.notEqual(await letterId(changed), await letterId(letter));
  assert.notEqual((await checkLetter(changed, cards)).state, "closed");
});

test("turning a no into a yes breaks its signature", async () => {
  const letter = await say(await say(await say(fresh(), "zara"), "bilal"), "mei", "no");
  letter.answers[2].answer = "yes";
  assert.equal((await checkLetter(letter, cards)).state, "broken");
});

test("a letter with an unread card is never closed", async () => {
  const letter = await say(await say(await say(fresh(), "zara"), "bilal"), "mei");
  assert.equal((await checkLetter(letter, cards.filter(c => c.name !== "Mei"))).state, "open");
});

test("a thing that left its card breaks the letter", async () => {
  const letter = await say(await say(await say(fresh(), "zara"), "bilal"), "mei");
  const later = cards.map(c => c.name === "Bilal" ? { ...c, gives: [] } : c);
  assert.equal((await checkLetter(letter, later)).state, "broken");
});

test("a letter runs out after a week", async () => {
  const letter = await say(fresh(), "zara");
  const late = new Date(Date.now() + 8 * 86400000);
  assert.equal((await checkLetter(letter, cards, late)).state, "expired");
  await assert.rejects(answerLetter(letter, { site: S("bilal"), answer: "yes", privateKey: keys[S("bilal")], now: late }), /run out/);
});

test("the letter goes round in order and then home", async () => {
  let letter = await say(fresh(), "zara");
  assert.equal(nextStop(letter, S("zara")), S("bilal"));
  letter = await say(letter, "bilal");
  assert.equal(nextStop(letter, S("bilal")), S("mei"));
  letter = await say(letter, "mei");
  assert.equal(nextStop(letter, S("mei")), S("zara"));
});

test("a letter survives the trip in a link", async () => {
  const letter = await say(await say(await say(fresh(), "zara"), "bilal"), "mei");
  const packed = await packLetter(letter);
  assert.ok(packed.length < 1600, `${packed.length} characters`);
  assert.deepEqual(await unpackLetter(packed), letter);
  await assert.rejects(unpackLetter(packed.slice(0, 90)), /damaged/);
  await assert.rejects(unpackLetter("x".repeat(20000)), /too long/);
});

test("a link cannot smuggle in an open chain or a strange address", () => {
  const open = structuredClone(fresh());
  open.hands[2].to = S("omar");
  assert.throws(() => parseLetter(open), /not closed/);
  const strange = structuredClone(fresh());
  strange.hands[0].from = strange.by = "javascript:alert(1)/x";
  assert.throws(() => parseLetter(strange));
});

test("only real page addresses are allowed", () => {
  for (const good of ["https://a.example/a_swaps", "https://a.example/me/a_swaps", "http://localhost:4101/a_swaps"]) assert.ok(isSite(good), good);
  for (const bad of ["http://a.example/a", "https://a.example/", "https://u:p@a.example/a", "https://a.example/a?x=1", "file:///a", "https://a.example/../a", 7]) assert.ok(!isSite(bad), String(bad));
});

test("a card must describe its own page and must not leak a private key", () => {
  const good = cards[0];
  assert.throws(() => parseCard(good, S("mei")), /different page/);
  assert.throws(() => parseCard({ ...good, key: { ...good.key, d: "x" } }, good.site), /private key/);
  assert.equal(parseCard({ ...good, name: "Za\u202era" }, good.site).name, "Za ra");
  assert.ok(!("extra" in parseCard({ ...good, extra: 1 }, good.site)));
});

test("reading a card goes through the manifest and refuses another network name", async () => {
  const files = {
    "https://zara.example/agent-manifest.json": { networks: [{ name: "zara_swaps" }], swap_card: "./swap-card.json" },
    "https://zara.example/swap-card.json": cards[0],
  };
  const seen = [];
  const fetcher = async (url, options) => {
    seen.push(url);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    return new Response(JSON.stringify(files[url] ?? {}), { status: files[url] ? 200 : 404 });
  };
  assert.equal((await readCard(S("zara"), fetcher)).name, "Zara");
  assert.equal(seen.length, 2);
  await assert.rejects(readCard("https://zara.example/other", fetcher), /does not publish/);
});
