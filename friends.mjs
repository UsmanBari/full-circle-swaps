// Real people's pages, hosted next to the demo.
//   node friends.mjs add "full-circle-page:..."   keep the page a friend sent
//   node friends.mjs list                         who is here, and which loops work now
//   node friends.mjs remove ali                   take somebody's page away
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { baseOf, networkOf, parseCard } from "./src/js/card.js";
import { swapCard } from "./src/js/make-site.js";
import { findLoops } from "./src/js/loop.js";
import { unpack, INVITE } from "./src/js/invite.js";

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), "friends");
const [command, value] = process.argv.slice(2);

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

async function all() {
  if (!existsSync(FOLDER)) return [];
  return Promise.all((await readdir(FOLDER)).filter(f => f.endsWith(".json")).sort().map(async f => JSON.parse(await readFile(join(FOLDER, f), "utf8"))));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    if (command === "add") {
      const person = await readInvite(value ?? "");
      await mkdir(FOLDER, { recursive: true });
      await writeFile(join(FOLDER, `${person.slug}.json`), `${JSON.stringify(person, null, 2)}\n`);
      console.log(`${person.name} is in: ${baseOf(person.site)}`);
    } else if (command === "remove") {
      if (!/^[a-z0-9]{1,20}$/.test(value ?? "")) throw new Error("Which one? Give the short name, such as ali");
      await rm(join(FOLDER, `${value}.json`));
      console.log(`${value} is out. Build and publish again.`);
    } else if (command !== "list") {
      throw new Error("Use: add, list or remove");
    }
    const people = await all();
    const cards = people.map(p => ({ ...p, knows: p.knows }));
    console.log(`\n${people.length} people: ${people.map(p => p.name).join(", ") || "nobody yet"}`);
    const seen = new Set();
    for (const { site } of people) {
      for (const loop of findLoops({ cards, start: site })) {
        const id = [...loop.sites].sort().join() + loop.sites.length;
        if (seen.has(id)) continue;
        seen.add(id);
        console.log(`loop: ${loop.hands.map(hand => `${people.find(p => p.site === hand.from).name} gives ${hand.give.title} to ${people.find(p => p.site === hand.to).name}`).join("; ")}`);
      }
    }
    if (people.length && !seen.size) console.log("No loop with exact words yet. Look for wishes that mean the same thing.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
