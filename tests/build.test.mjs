import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PEOPLE } from "../people.mjs";
import { neighbours, personPage } from "../src/js/class.js";

test("the demo people keep their keys, so an open letter still works after an update", async () => {
  const keys = JSON.parse(await readFile(new URL("../demo-keys.json", import.meta.url), "utf8"));
  const open = PEOPLE.map(({ slug }) => `${slug} ${keys[slug].x} ${keys[slug].y}`).join("\n");
  assert.equal(createHash("sha256").update(open).digest("hex"), "6c041f8111210f4d3406e9ab71461b65a0007400c8d2aa10ac22f97d269677bb");
});

test("in a class, everybody links to at most six others, and nobody is cut off", () => {
  for (const size of [1, 2, 3, 7, 40]) {
    const people = Array.from({ length: size }, (_, i) => ({ site: `https://class.example/p${i}/p${i}_swaps`, name: `P${i}` }));
    const links = people.map((_, i) => neighbours(people, i).map(k => k.site));
    links.forEach((sites, i) => assert.ok(sites.length <= 6 && !sites.includes(people[i].site)));
    const reached = new Set([people[0].site]);
    for (const site of reached) for (const next of links[people.findIndex(p => p.site === site)]) reached.add(next);
    assert.equal(reached.size, size);
  }
});

test("a class member's page uses the shared files one folder up, and its own data files", () => {
  const page = personPage('<link href="styles.css"><link href="theme.css"><a href="make.html">Make your own</a><a href="swap-card.json">', ["styles.css", "make.html"]);
  assert.equal(page, '<link href="../styles.css"><link href="theme.css"><a href="../">Class page</a><a href="swap-card.json">');
});
