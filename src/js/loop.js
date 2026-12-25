// The loop finder. Plain code: no AI, no network, no page. Everything here is tested in
// tests/loop.test.mjs.
//
// Each person has a public card with things they give and things they need. A hand-off is
// "from gives one thing that to needs". A loop is a closed chain of hand-offs in which
// every person gives once and gets once.

/** Loops longer than this are too hard for real people to arrange. */
export const MAX_PEOPLE = 6;

/** Stops the search on a huge set of cards, so a page can never hang. */
const MAX_STEPS = 200000;
const MAX_LOOPS = 200;

/** Makes two spellings of one tag equal: "Guitar Lessons" and "guitar-lessons". */
export function tagOf(text) {
  return String(text ?? "").trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

/** The name of one plain-words match, made by a person or an agent, never by this code. */
export function linkKey({ from, give, to, need }) {
  return JSON.stringify([from, give, to, need]);
}

/**
 * The best hand-off from one person to another, or null.
 *
 * An exact tag match wins over a plain-words match, then the need the receiver listed first.
 */
export function handOff(from, to, links = new Set()) {
  if (from.site === to.site) return null;
  let best = null;
  for (const give of from.gives) {
    to.needs.forEach((need, rank) => {
      const exact = Boolean(give.tag) && tagOf(give.tag) === tagOf(need.tag);
      const linked = links.has(linkKey({ from: from.site, give: give.id, to: to.site, need: need.id }));
      if (!exact && !linked) return;
      const hand = {
        from: from.site, to: to.site, plain: !exact, rank,
        give: { id: give.id, title: give.title },
        need: { id: need.id, title: need.title },
      };
      const better = !best || (best.plain && !hand.plain)
        || (best.plain === hand.plain && rank < best.rank);
      if (better) best = hand;
    });
  }
  return best;
}

/**
 * Every loop that goes through one person, best first.
 *
 * @param cards   The cards read so far.
 * @param start   The site that must be in the loop.
 * @param links   Plain-words matches that a person or an agent added (linkKey values).
 * @param without Sites to leave out, such as somebody who said no.
 * @param keep    Sites to keep if possible, such as people who already said yes.
 */
export function findLoops({ cards, start, links = new Set(), without = new Set(), keep = new Set(), maxPeople = MAX_PEOPLE }) {
  const people = new Map();
  for (const card of cards) if (!without.has(card.site)) people.set(card.site, card);
  if (!people.has(start)) return [];

  // Who can give to whom.
  const next = new Map();
  const before = new Map();
  for (const a of people.values()) {
    for (const b of people.values()) {
      const hand = handOff(a, b, links);
      if (!hand) continue;
      if (!next.has(a.site)) next.set(a.site, []);
      if (!before.has(b.site)) before.set(b.site, []);
      next.get(a.site).push(hand);
      before.get(b.site).push(a.site);
    }
  }

  // How many hand-offs each person is from the start. A path that cannot get back in time
  // is dropped at once.
  const home = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const site = queue.shift();
    for (const from of before.get(site) ?? []) {
      if (!home.has(from)) {
        home.set(from, home.get(site) + 1);
        queue.push(from);
      }
    }
  }

  const loops = [];
  let steps = 0;
  const walk = (path, seen) => {
    const at = path.length ? path[path.length - 1].to : start;
    for (const hand of next.get(at) ?? []) {
      if (++steps > MAX_STEPS || loops.length >= MAX_LOOPS) return;
      if (hand.to === start) {
        if (path.length) loops.push(describe([...path, hand]));
        continue;
      }
      if (seen.has(hand.to) || !home.has(hand.to)) continue;
      if (path.length + 1 + home.get(hand.to) > maxPeople) continue;
      seen.add(hand.to);
      walk([...path, hand], seen);
      seen.delete(hand.to);
    }
  };
  walk([], new Set([start]));

  const kept = loop => loop.sites.filter(site => keep.has(site)).length;
  return loops.sort((a, b) =>
    kept(b) - kept(a)
    || a.plain - b.plain
    || a.sites.length - b.sites.length
    || a.wish - b.wish
    || (a.key < b.key ? -1 : 1));
}

function describe(hands) {
  return {
    key: hands.map(hand => `${hand.from}#${hand.give.id}`).join(" > "),
    sites: hands.map(hand => hand.from),
    hands,
    plain: hands.filter(hand => hand.plain).length,
    wish: hands.reduce((sum, hand) => sum + hand.rank, 0),
  };
}

/**
 * Look again after somebody said no. That person is left out, and the people who already
 * said yes are kept when any loop allows it. Everybody is asked again for the new loop:
 * a yes only ever counts for the exact loop it was given for.
 */
export function repair({ cards, start, links, letter, without = new Set() }) {
  const noes = letter.answers.filter(a => a.answer === "no").map(a => a.site);
  const yeses = letter.answers.filter(a => a.answer === "yes").map(a => a.site);
  return findLoops({
    cards, start, links,
    without: new Set([...without, ...noes]),
    keep: new Set(yeses),
  });
}

/** How many pairs could simply swap with each other. This is what a person would look for. */
export function directSwaps(cards, links = new Set()) {
  let pairs = 0;
  let direct = 0;
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      pairs++;
      if (handOff(cards[i], cards[j], links) && handOff(cards[j], cards[i], links)) direct++;
    }
  }
  return { pairs, direct };
}

/** Needs and gives with no tag. Code cannot match them; a person or an agent can. */
export function plainWords(cards) {
  const found = [];
  for (const card of cards) {
    for (const need of card.needs) if (!need.tag) found.push({ site: card.site, name: card.name, side: "need", id: need.id, title: need.title });
    for (const give of card.gives) if (!give.tag) found.push({ site: card.site, name: card.name, side: "give", id: give.id, title: give.title });
  }
  return found;
}
