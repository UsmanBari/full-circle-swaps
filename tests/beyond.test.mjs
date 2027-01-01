import test from "node:test";
import assert from "node:assert/strict";
import { goodMatches, searchWords, RAYO } from "../src/js/beyond.js";
import { manifest, network } from "../src/js/make-site.js";

const hit = (more = {}) => ({ networkUrl: "https://cafe.example/repaircafe", name: "Repair Café", description: "Fixes bikes.", coverage: 1, cover: 1, ...more });

test("only sites that match every word are shown, at most three", () => {
  const shown = goodMatches({ results: [hit(), hit({ networkUrl: "https://b.example/b", coverage: 0.5 }), hit({ networkUrl: "https://c.example/c", cover: 0.4 }), ...[1, 2, 3, 4].map(n => hit({ networkUrl: `https://d${n}.example/d` }))] });
  assert.deepEqual(shown.map(s => s.url), ["https://cafe.example/", "https://d1.example/", "https://d2.example/"]);
});

test("an answer from another site is only data", () => {
  for (const bad of [null, "text", {}, { results: "all" }, { results: [null, {}, hit({ networkUrl: "javascript:alert(1)" }), hit({ networkUrl: "http://plain.example/x" })] }]) assert.deepEqual(goodMatches(bad), []);
  const [long] = goodMatches({ results: [hit({ name: "\u202eevil\u0000", description: "x".repeat(900) })] });
  assert.equal(long.name, "evil");
  assert.equal(long.about.length, 200);
  assert.deepEqual(goodMatches({ results: [hit()] }, ["https://cafe.example/repaircafe"]), [], "not somebody this page already knows");
});

test("the words to look for come from the card", () => {
  assert.equal(searchWords("a bike repair"), "bike repair");
  assert.equal(searchWords("somebody to stop my cover letters"), "to stop my cover letters");
});

test("the agent may ask Rayo, and the manifest says so", () => {
  const person = { name: "Ali", slug: "ali", color: "#ffffff", knows: [] };
  assert.ok(network(person).tools[0].tools.includes(RAYO.site));
  assert.ok(network(person).tools[0].instructions.includes(RAYO.tool));
  assert.ok(!network(person).tools[1].tools.includes(RAYO.site));
  assert.deepEqual(manifest(person).allowed_peers, ["https://akshit9162.github.io"]);
});
