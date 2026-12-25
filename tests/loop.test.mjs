import test from "node:test";
import assert from "node:assert/strict";
import { findLoops, repair, directSwaps, handOff, linkKey, plainWords, tagOf } from "../src/js/loop.js";
import { demoCards, siteOf, random } from "./helpers.mjs";

const S = siteOf;
const { cards } = await demoCards();
const names = loop => loop.sites.map(site => cards.find(c => c.site === site).name).join(">");
const person = (site, gives, needs) => ({
  site, name: site,
  gives: gives.map((tag, i) => ({ id: `g${i}`, title: tag, tag })),
  needs: needs.map((tag, i) => ({ id: `n${i}`, title: tag, tag })),
});

test("the demo has no direct swap at all", () => {
  assert.deepEqual(directSwaps(cards), { pairs: 15, direct: 0 });
});

test("Zara's best loop is three people", () => {
  assert.equal(names(findLoops({ cards, start: S("zara") })[0]), "Zara>Bilal>Mei");
});

test("a person Zara knows is not enough: the loop needs a friend of a friend", () => {
  const known = cards.filter(c => ["Zara", "Bilal", "Hana"].includes(c.name));
  assert.equal(findLoops({ cards: known, start: S("zara") }).length, 0);
});

test("every demo person except Omar can start a loop with exact words", () => {
  for (const card of cards) {
    const found = findLoops({ cards, start: card.site }).length;
    assert.equal(found > 0, card.name !== "Omar", card.name);
  }
});

test("Omar's plain words match nothing until somebody links them", () => {
  assert.equal(plainWords(cards).length, 1);
  const links = new Set([linkKey({ from: S("zara"), give: "proofreading", to: S("omar"), need: "letters" })]);
  const loops = findLoops({ cards, start: S("omar"), links });
  assert.equal(names(loops[0]), "Omar>Mei>Zara");
  assert.equal(loops[0].plain, 1);
});

test("an exact loop ranks above a plain-words loop of the same size", () => {
  const links = new Set([linkKey({ from: S("zara"), give: "proofreading", to: S("omar"), need: "letters" })]);
  const loops = findLoops({ cards, start: S("zara"), links });
  assert.equal(names(loops[0]), "Zara>Bilal>Mei");
  assert.ok(loops.some(loop => names(loop) === "Zara>Omar>Mei"));
});

const letter = (...answers) => ({ answers: answers.map(([slug, answer]) => ({ site: S(slug), answer })) });

test("repair after Mei's no keeps Bilal, who said yes", () => {
  const loops = repair({ cards, start: S("zara"), letter: letter(["zara", "yes"], ["bilal", "yes"], ["mei", "no"]) });
  assert.equal(names(loops[0]), "Zara>Bilal>Hana>Tomas");
});

test("repair after Bilal's no finds a loop without him", () => {
  const loops = repair({ cards, start: S("zara"), letter: letter(["zara", "yes"], ["bilal", "no"]) });
  assert.equal(names(loops[0]), "Zara>Hana>Tomas");
});

test("repair says so when nothing is left", () => {
  const loops = repair({ cards, start: S("zara"), letter: letter(["mei", "no"]), without: new Set([S("tomas")]) });
  assert.deepEqual(loops, []);
});

test("nobody gives to themselves and tags ignore spelling", () => {
  const solo = person("a", ["x"], ["x"]);
  assert.equal(handOff(solo, solo), null);
  assert.equal(tagOf("  Guitar  Lessons! "), "guitar-lessons");
  assert.equal(tagOf("ریاضی کی کتاب"), "ریاضی-کی-کتاب");
});

test("an empty tag never matches another empty tag", () => {
  const a = { site: "a", name: "a", gives: [{ id: "g", title: "g" }], needs: [] };
  const b = { site: "b", name: "b", gives: [], needs: [{ id: "n", title: "n" }] };
  assert.equal(handOff(a, b), null);
});

// The finder prunes, so check it against a slow search that tries every order.
function slowLoops(people, start, max) {
  const found = new Set();
  const others = people.filter(p => p.site !== start);
  const first = people.find(p => p.site === start);
  const go = path => {
    if (path.length > 1 && handOff(path.at(-1), first)) found.add(path.map(p => p.site).join(">"));
    if (path.length === max) return;
    for (const p of others) if (!path.includes(p) && handOff(path.at(-1), p)) go([...path, p]);
  };
  go([first]);
  return found;
}

test("300 random towns: same loops as a slow full search, and every loop is sound", () => {
  const tags = ["a", "b", "c", "d", "e", "f"];
  for (let seed = 1; seed <= 300; seed++) {
    const next = random(seed);
    const pick = n => tags.filter(() => next() < n);
    const people = Array.from({ length: 3 + Math.floor(next() * 4) }, (_, i) => person(`p${i}`, pick(0.25), pick(0.25)));
    const loops = findLoops({ cards: people, start: "p0", maxPeople: 5 });
    assert.deepEqual(new Set(loops.map(l => l.sites.join(">"))), slowLoops(people, "p0", 5), `seed ${seed}`);
    for (const loop of loops) {
      assert.equal(new Set(loop.sites).size, loop.sites.length);
      loop.hands.forEach((hand, i) => {
        assert.equal(hand.to, loop.hands[(i + 1) % loop.hands.length].from);
        const from = people.find(p => p.site === hand.from);
        const to = people.find(p => p.site === hand.to);
        assert.equal(from.gives.find(g => g.id === hand.give.id).tag, to.needs.find(n => n.id === hand.need.id).tag);
      });
    }
  }
});

test("a crowded town of 120 people answers quickly", () => {
  const next = random(7);
  const tag = () => `t${Math.floor(next() * 25)}`;
  const people = Array.from({ length: 120 }, (_, i) => person(`p${i}`, [tag(), tag()], [tag(), tag()]));
  const began = performance.now();
  const loops = findLoops({ cards: people, start: "p0" });
  assert.ok(loops.length > 0);
  assert.ok(performance.now() - began < 1500, `took ${performance.now() - began} ms`);
});
