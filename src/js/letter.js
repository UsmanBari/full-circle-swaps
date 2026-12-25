// The letter: one proposed loop that travels from person to person inside a link.
//
// There is no server to store an answer, so the letter carries the answers itself. Each
// person signs on their own site with their own key, and anybody can check a signature
// against the public key on that person's card.
import { isSite } from "./card.js";

export const FORMAT = "full-circle/1";
export const DAYS_OPEN = 7;
const MAX_LINK = 12000;

const bytes = text => new TextEncoder().encode(text);

export function toBase64Url(buffer) {
  let binary = "";
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(value) {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

/** JSON with sorted keys, so every browser signs exactly the same bytes. */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** The part of a letter that everybody signs. Changing any of it changes the id. */
function terms(letter) {
  return { format: letter.format, by: letter.by, made: letter.made, until: letter.until, hands: letter.hands };
}

/** The letter's id: a hash of its terms. A yes names this id, so it fits no other loop. */
export async function letterId(letter) {
  return toBase64Url(await crypto.subtle.digest("SHA-256", bytes(canonical(terms(letter)))));
}

/** Write a new, unanswered letter for a loop from findLoops(). */
export function writeLetter(loop, cards, now = new Date()) {
  const card = new Map(cards.map(c => [c.site, c]));
  return {
    format: FORMAT,
    by: loop.sites[0],
    made: now.toISOString(),
    until: new Date(now.getTime() + DAYS_OPEN * 86400000).toISOString(),
    hands: loop.hands.map(hand => ({
      from: hand.from, to: hand.to, give: hand.give, need: hand.need, plain: hand.plain,
    })),
    names: Object.fromEntries(loop.sites.map(site => [site, card.get(site).name])),
    answers: [],
  };
}

export async function importKey(jwk, use) {
  return crypto.subtle.importKey("jwk", { ...jwk, key_ops: [use], ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, [use]);
}

const signedText = (id, answer) => bytes(canonical({ letter: id, site: answer.site, answer: answer.answer, at: answer.at }));
const ALGORITHM = { name: "ECDSA", hash: "SHA-256" };

/** Add one person's signed yes or no. An earlier answer from them is replaced. */
export async function answerLetter(letter, { site, answer, privateKey, now = new Date() }) {
  if (answer !== "yes" && answer !== "no") throw new Error("An answer is yes or no");
  if (!letter.hands.some(hand => hand.from === site)) throw new Error("This person is not in the loop");
  if (now > new Date(letter.until)) throw new Error("This letter has run out");
  const entry = { site, answer, at: now.toISOString() };
  const signature = await crypto.subtle.sign(ALGORITHM, await importKey(privateKey, "sign"), signedText(await letterId(letter), entry));
  return { ...letter, answers: [...letter.answers.filter(a => a.site !== site), { ...entry, sig: toBase64Url(signature) }] };
}

/**
 * Check a letter against the cards on each person's own site.
 *
 * Returns who gave a real answer, who has a false signature, whose card no longer offers
 * the thing, and the state: "closed" only when every person's signed yes is real.
 */
export async function checkLetter(letter, cards, now = new Date()) {
  const id = await letterId(letter);
  const byCard = new Map(cards.map(c => [c.site, c]));
  const people = [];
  for (const hand of letter.hands) {
    const card = byCard.get(hand.from);
    const entry = letter.answers.find(a => a.site === hand.from);
    const person = { site: hand.from, name: card?.name ?? letter.names[hand.from], answer: null, checked: Boolean(card), problem: "" };
    if (card && !card.gives.some(g => g.id === hand.give.id && g.title === hand.give.title)) person.problem = "no longer offers this";
    const back = letter.hands.find(h => h.to === hand.from);
    if (card && !card.needs.some(n => n.id === back.need.id && n.title === back.need.title)) person.problem = "no longer needs this";
    if (entry && card) {
      let real = false;
      try {
        real = await crypto.subtle.verify(ALGORITHM, await importKey(card.key, "verify"), fromBase64Url(entry.sig), signedText(id, entry));
      } catch { /* A broken signature is a false one. */ }
      if (real && new Date(entry.at) <= new Date(letter.until)) person.answer = entry.answer;
      else person.problem = "the signature is not theirs";
    }
    people.push(person);
  }
  let state = "open";
  if (people.some(p => p.answer === "no")) state = "stopped";
  else if (people.some(p => p.problem)) state = "broken";
  else if (people.every(p => p.answer === "yes")) state = "closed";
  else if (now > new Date(letter.until)) state = "expired";
  return { id, state, people };
}

/** The next person after one site who has not answered yet, or the writer when all have. */
export function nextStop(letter, site) {
  const order = letter.hands.map(hand => hand.from);
  const answered = new Set(letter.answers.map(a => a.site));
  const at = Math.max(0, order.indexOf(site));
  for (let step = 1; step <= order.length; step++) {
    const candidate = order[(at + step) % order.length];
    if (candidate !== site && !answered.has(candidate)) return candidate;
  }
  return letter.by;
}

/** Check the shape of a letter from a link. Its text is still untrusted. Throws. */
export function parseLetter(raw) {
  const fail = why => { throw new Error(`This link does not hold a whole letter (${why}).`); };
  const short = (value, max) => typeof value === "string" && value.length > 0 && value.length <= max;
  if (!raw || raw.format !== FORMAT) fail("format");
  if (!isSite(raw.by)) fail("writer");
  if (Number.isNaN(Date.parse(raw.made)) || Number.isNaN(Date.parse(raw.until))) fail("dates");
  if (Date.parse(raw.until) - Date.parse(raw.made) > (DAYS_OPEN + 1) * 86400000) fail("dates");
  if (!Array.isArray(raw.hands) || raw.hands.length < 2 || raw.hands.length > 12) fail("hand-offs");
  const sites = new Set();
  const hands = raw.hands.map((hand, i) => {
    const after = raw.hands[(i + 1) % raw.hands.length];
    if (!isSite(hand?.from) || hand.to !== after?.from || sites.has(hand.from)) fail("the loop is not closed");
    sites.add(hand.from);
    for (const item of [hand.give, hand.need]) if (!short(item?.id, 40) || !short(item?.title, 90)) fail("things");
    return {
      from: hand.from, to: hand.to, plain: hand.plain === true,
      give: { id: hand.give.id, title: hand.give.title },
      need: { id: hand.need.id, title: hand.need.title },
    };
  });
  if (!sites.has(raw.by)) fail("writer");
  if (!Array.isArray(raw.answers) || raw.answers.length > hands.length) fail("answers");
  const seen = new Set();
  const answers = raw.answers.map(a => {
    if (!sites.has(a?.site) || seen.has(a.site) || !["yes", "no"].includes(a.answer) || !short(a.sig, 120) || Number.isNaN(Date.parse(a.at))) fail("answers");
    seen.add(a.site);
    return { site: a.site, answer: a.answer, at: a.at, sig: a.sig };
  });
  const names = {};
  for (const site of sites) names[site] = short(raw.names?.[site], 40) ? raw.names[site] : new URL(site).host;
  return { format: FORMAT, by: raw.by, made: raw.made, until: raw.until, hands, names, answers };
}

async function pipe(data, stream) {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());
}

/** Pack a letter into text that fits in a link. */
export async function packLetter(letter) {
  return toBase64Url(await pipe(bytes(JSON.stringify(letter)), new CompressionStream("deflate-raw")));
}

/** Open the text from a link. Throws when it is damaged. */
export async function unpackLetter(text) {
  if (text.length > MAX_LINK) throw new Error("This link is too long to be a letter.");
  let raw;
  try {
    raw = JSON.parse(new TextDecoder().decode(await pipe(fromBase64Url(text), new DecompressionStream("deflate-raw"))));
  } catch {
    throw new Error("This link is damaged. Ask for it again.");
  }
  return parseLetter(raw);
}
