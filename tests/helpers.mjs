import { PEOPLE } from "../people.mjs";
import { parseCard } from "../src/js/card.js";

export const siteOf = slug => `https://${slug}.example/${slug}_swaps`;

/** The demo cards with fresh keys. */
export async function demoCards() {
  const keys = {};
  const cards = [];
  for (const person of PEOPLE) {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    keys[siteOf(person.slug)] = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const { slug, ...rest } = person;
    cards.push(parseCard({
      ...rest, format: "swap-card/1", site: siteOf(slug), demo: true,
      key: await crypto.subtle.exportKey("jwk", pair.publicKey),
      knows: person.knows.map(k => ({ site: siteOf(k), name: k })),
    }, siteOf(slug)));
  }
  return { cards, keys };
}

/** Repeatable random numbers. */
export function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
