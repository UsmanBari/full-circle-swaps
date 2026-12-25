// The text a friend sends to the person who hosts their page. It holds public things only:
// never the private key.
import { fromBase64Url, toBase64Url } from "./letter.js";
import { baseOf, networkOf, parseCard } from "./card.js";
import { swapCard } from "./make-site.js";

export const INVITE = "full-circle-page:";

const through = async (data, stream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());

export async function pack(person) {
  const { slug, name, color, about, gives, needs, knows, site, publicKey } = person;
  const { kty, crv, x, y } = publicKey;
  const open = { slug, name, color, about, gives, needs, knows, site, publicKey: { kty, crv, x, y } };
  return INVITE + toBase64Url(await through(new TextEncoder().encode(JSON.stringify(open)), new CompressionStream("deflate-raw")));
}

export async function unpack(text) {
  if (text.length > 12000) throw new Error("That text is too long to be a page");
  try {
    return JSON.parse(new TextDecoder().decode(await through(fromBase64Url(text), new DecompressionStream("deflate-raw"))));
  } catch {
    throw new Error("That text is damaged. Ask for it again, and copy all of it");
  }
}

/** Check what a friend sent, exactly as strictly as a card from an unknown site. */
export async function readInvite(text) {
  const found = text.match(new RegExp(`${INVITE}([\\w-]+)`));
  if (!found) throw new Error(`That is not a page. It must start with ${INVITE}`);
  const person = await unpack(found[1]);
  const card = parseCard(swapCard({ ...person, demo: false }), person.site);
  const slug = networkOf(card.site).replace(/_swaps$/, "");
  if (!/^[a-z0-9]{1,20}$/.test(slug) || !baseOf(card.site).endsWith(`/${slug}/`)) throw new Error("The page's address and name do not fit together");
  const { site, name, color, about, gives, needs, knows, key } = card;
  return { slug, name, color, ...(about ? { about } : {}), gives, needs, knows, site, publicKey: key };
}
