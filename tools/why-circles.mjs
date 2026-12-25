// How much does a circle help? Made-up campuses, the same loop finder as the site.
//   node tools/why-circles.mjs
// Each student gives 2 things and needs 2 things, picked at random from the same list.
// This is a simulation. Real wishes are not random, so it shows the idea, not a forecast.
import { findLoops } from "../src/js/loop.js";

function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CAMPUSES = 200;
console.log("students  kinds of things  direct swap  up to 3 people  up to 4 people");
for (const [students, kinds] of [[10, 20], [20, 20], [30, 20], [30, 40], [60, 40]]) {
  const reached = { 2: 0, 3: 0, 4: 0 };
  for (let seed = 1; seed <= CAMPUSES; seed++) {
    const next = random(seed * 1000 + students + kinds);
    const cards = Array.from({ length: students }, (_, i) => {
      const picked = new Set();
      while (picked.size < 4) picked.add(`t${Math.floor(next() * kinds)}`);
      const item = tag => ({ id: tag, title: tag, tag });
      const all = [...picked].map(item);
      return { site: `s${i}`, name: `s${i}`, gives: all.slice(0, 2), needs: all.slice(2) };
    });
    for (const size of [2, 3, 4]) if (findLoops({ cards, start: "s0", maxPeople: size }).length) reached[size]++;
  }
  const share = n => `${Math.round((100 * n) / CAMPUSES)}%`.padStart(4);
  console.log(`${String(students).padStart(8)}  ${String(kinds).padStart(15)}  ${share(reached[2]).padStart(11)}  ${share(reached[3]).padStart(11)}  ${share(reached[4]).padStart(17)}`);
}
