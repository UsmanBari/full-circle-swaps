// swap-card/1: the small public file in which one person says what they give, what they
// need and whose pages they know. A page finds it through agent-manifest.json, the way the
// Open Agentic Web spec finds a network (section 3.2).
import { tagOf } from "./loop.js";

export const FORMAT = "swap-card/1";
const MAX_BYTES = 64 * 1024;
const COLOR = /^#[0-9a-f]{6}$/i;
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** The folder of a network URL: https://zara.example/zara_swaps -> https://zara.example/ */
export function baseOf(site) {
  return site.slice(0, site.lastIndexOf("/") + 1);
}

/** The network name at the end of a network URL. */
export function networkOf(site) {
  return site.slice(site.lastIndexOf("/") + 1);
}

/** Tell whether a string is a network URL this page may contact. */
export function isSite(value) {
  if (typeof value !== "string" || value.length > 300) return false;
  let url;
  try { url = new URL(value); } catch { return false; }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return (url.protocol === "https:" || (url.protocol === "http:" && loopback))
    && !url.username && !url.search && !url.hash
    && url.href === value && /^[A-Za-z0-9._-]+$/.test(networkOf(value));
}

function text(value, max, what) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error(`${what} must be text of 1 to ${max} characters`);
  // Control and direction characters could make a card look like something else.
  return value.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, " ").trim();
}

function items(list, what) {
  if (!Array.isArray(list) || list.length > 12) throw new Error(`${what} must be a list of at most 12 things`);
  const seen = new Set();
  return list.map(raw => {
    if (!ID.test(raw?.id ?? "") || seen.has(raw.id)) throw new Error(`${what}: each thing needs its own id`);
    seen.add(raw.id);
    const item = { id: raw.id, title: text(raw.title, 90, `${what} title`) };
    if (raw.tag) item.tag = tagOf(text(raw.tag, 40, `${what} tag`));
    if (raw.art) item.art = text(raw.art, 20, `${what} art`);
    if (raw.note) item.note = text(raw.note, 160, `${what} note`);
    return item;
  });
}

/** Check a card from another site and keep only the fields this format knows. Throws. */
export function parseCard(raw, site) {
  if (!raw || typeof raw !== "object" || raw.format !== FORMAT) throw new Error(`This is not a ${FORMAT} card`);
  if (raw.site !== site) throw new Error("The card names a different page as its own");
  const key = raw.key;
  if (key?.kty !== "EC" || key.crv !== "P-256" || typeof key.x !== "string" || typeof key.y !== "string") throw new Error("The card has no usable public key");
  if (key.d) throw new Error("The card holds a private key, so nobody can trust it");
  if (!Array.isArray(raw.knows) || raw.knows.length > 30) throw new Error("knows must be a list of at most 30 pages");
  return {
    format: FORMAT,
    site,
    name: text(raw.name, 40, "name"),
    color: COLOR.test(raw.color ?? "") ? raw.color : "#c9c4d6",
    ...(raw.about ? { about: text(raw.about, 200, "about") } : {}),
    demo: raw.demo === true,
    key: { kty: "EC", crv: "P-256", x: key.x, y: key.y },
    gives: items(raw.gives, "gives"),
    needs: items(raw.needs, "needs"),
    knows: raw.knows.filter(k => isSite(k?.site) && k.site !== site).map(k => ({ site: k.site, name: text(k.name, 40, "knows name") })),
  };
}

async function getJson(url, fetcher) {
  const response = await fetcher(url, {
    credentials: "omit",
    // The visitor agreed to one origin. A redirect could lead to another.
    redirect: "error",
    cache: "no-cache",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  const body = await response.text();
  if (body.length > MAX_BYTES) throw new Error("The file is too large");
  return JSON.parse(body);
}

/**
 * Read one person's card from their own site. Call it only after the visitor agreed to
 * contact that origin.
 */
export async function readCard(site, fetcher = fetch) {
  if (!isSite(site)) throw new Error("That is not the address of a swap page");
  const base = baseOf(site);
  const manifest = await getJson(new URL("agent-manifest.json", base).href, fetcher);
  if (!manifest?.networks?.some?.(network => network.name === networkOf(site))) throw new Error("The page does not publish that agent network");
  const cardUrl = new URL(manifest.swap_card ?? "swap-card.json", base);
  if (cardUrl.origin !== new URL(base).origin) throw new Error("The card is on a different site");
  return parseCard(await getJson(cardUrl.href, fetcher), site);
}
