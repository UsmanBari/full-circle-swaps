// Builds one complete static site for each demo person.
//   node build.mjs                      -> dist/<person>/ for http://localhost:4101 to 4106
//   node build.mjs --origins my.json    -> the same for your own addresses
//   node build.mjs --origins origins.github.json --pages
//                                       -> publish/<host>/..., ready for GitHub Pages
// Then it runs the challenge's own build check on every site.
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { PEOPLE } from "./people.mjs";
import { network, personalFiles } from "./src/js/make-site.js";
import { baseOf, isSite } from "./src/js/card.js";

const ROOT = dirname(fileURLToPath(import.meta.url));
const KIT = join(ROOT, "vendor/agentify-website");
const at = process.argv.indexOf("--origins");
const originsFile = at > 0 ? process.argv[at + 1] : join(ROOT, "origins.local.json");
const origins = JSON.parse(await readFile(originsFile, "utf8"));
const pages = process.argv.includes("--pages");

// Real people who sent their page to friends.mjs. They live next to the demo, and the two
// groups do not know each other. Friendship here goes both ways.
const friends = existsSync(join(ROOT, "friends")) ? await Promise.all((await readdir(join(ROOT, "friends"))).filter(f => f.endsWith(".json")).sort().map(async f => JSON.parse(await readFile(join(ROOT, "friends", f), "utf8")))) : [];
const siteOf = slug => {
  const base = origins[slug];
  const site = `${base}${slug}_swaps`;
  if (!base?.endsWith("/") || !isSite(site)) throw new Error(`${originsFile}: ${slug} needs an https address that ends in "/"`);
  return site;
};

// The demo people's keys are public on purpose, so that anybody can play all six people.
// They are kept in the repository, so an open letter still works after an update.
const keyFile = join(ROOT, "demo-keys.json");
const keys = existsSync(keyFile) ? JSON.parse(await readFile(keyFile, "utf8")) : {};
let made = 0;
for (const { slug } of PEOPLE) {
  if (keys[slug]) continue;
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
  keys[slug] = { kty, crv, x, y, d };
  made++;
}
if (made) await writeFile(keyFile, `${JSON.stringify(keys, null, 2)}\n`);

const people = [
  ...PEOPLE.map(person => ({
    ...person, demo: true, site: siteOf(person.slug), publicKey: keys[person.slug],
    knows: person.knows.map(k => ({ site: siteOf(k), name: PEOPLE.find(p => p.slug === k).name })),
  })),
  ...friends.map(friend => ({
    ...friend, demo: false,
    knows: friends.filter(f => f !== friend && (friend.knows.some(k => k.site === f.site) || f.knows.some(k => k.site === friend.site))).map(f => ({ site: f.site, name: f.name })),
  })),
];

/** Where a person's files go: dist/<person>, or the folder that their address names. */
function folderOf(person) {
  if (!pages) return join(ROOT, "dist", person.slug);
  const url = new URL(baseOf(person.site));
  return join(ROOT, "publish", url.host.replace(":", "_"), url.pathname);
}
if (pages) await rm(join(ROOT, "publish"), { recursive: true, force: true });

async function files(folder) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  return entries.filter(e => e.isFile()).map(e => relative(folder, join(e.parentPath, e.name)).replaceAll("\\", "/")).sort();
}

for (const full of people) {
  const person = full;
  const out = folderOf(full);
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await cp(join(ROOT, "src"), out, { recursive: true });
  await cp(join(KIT, "runtime"), join(out, "runtime"), { recursive: true });
  await cp(join(KIT, "templates/bridge/action-bridge.html"), join(out, "bridge/action-bridge.html"));
  // make.html packs these files into a new person's site.
  await writeFile(join(out, "shared-files.json"), `${JSON.stringify(await files(out))}\n`);

  for (const [path, body] of Object.entries(personalFiles(full))) {
    await mkdir(dirname(join(out, path)), { recursive: true });
    await writeFile(join(out, path), body);
  }
  if (full.demo) await writeFile(join(out, "demo-key.json"), `${JSON.stringify({ note: `${person.name} is a made-up person. This key is public on purpose, so that anybody can try the demo. A real person's key never leaves their own browser.`, key: keys[person.slug] }, null, 2)}\n`);

  // JSON is valid HOCON, so the challenge's builder can check the same network.
  const hocon = join(out, `${person.slug}_swaps.hocon`);
  await writeFile(hocon, `${JSON.stringify(network(full), null, 2)}\n`);
  try {
    const report = execFileSync(process.execPath, [join(KIT, "scripts/build_network.mjs"), hocon, "--manifest", join(out, "agent-manifest.json"), "--check"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const warnings = report.split("\n").filter(line => line.includes("WARNING") && !line.includes('No "cruse" block'));
    console.log(`${person.name.padEnd(6)} ${full.site}  official build check: OK${warnings.length ? `, ${warnings.length} warning(s)` : ""}`);
    for (const line of warnings) console.log(`  ${line}`);
    if (process.argv.includes("--verbose")) console.log(report);
  } catch (error) {
    console.error(`${person.name}: the official build check failed\n${error.stdout}${error.stderr}`);
    process.exitCode = 1;
  }
}

/**
 * The start address only sends visitors on to the first page. An agent, or the challenge's
 * check, may still ask it for a manifest, so it has one that points into that page's folder.
 */
function atTheDoor(manifest, folder) {
  const into = path => `${folder}${path.replace(/^\.\//, "")}`;
  return {
    ...manifest,
    networks: manifest.networks.map(n => ({ ...n, hocon: into(n.hocon) })),
    swap_card: into(manifest.swap_card),
    actions: { ...manifest.actions, module: into(manifest.actions.module), bridge: into(manifest.actions.bridge) },
  };
}

// GitHub Pages serves one folder tree for each repository. Its start page goes to Zara.
if (pages) {
  for (const host of new Set(people.map(p => new URL(p.site).host))) {
    const group = people.filter(p => new URL(p.site).host === host);
    const parts = new URL(baseOf(group[0].site)).pathname.split("/").filter(Boolean);
    const top = join(ROOT, "publish", host.replace(":", "_"), parts.length > 1 ? parts[0] : "");
    const first = `./${relative(top, folderOf(group.find(p => p.slug === "zara") ?? group[0])).replaceAll("\\", "/")}/`;
    await writeFile(join(top, "index.html"), `<!doctype html>\n<html lang="en"><meta charset="utf-8"><title>Full Circle</title><meta http-equiv="refresh" content="0; url=${first}"><a href="${first}">Open Full Circle</a></html>\n`);
    await writeFile(join(top, ".nojekyll"), "");
    await writeFile(join(top, "agent-manifest.json"), `${JSON.stringify(atTheDoor(JSON.parse(await readFile(join(folderOf(group.find(p => p.slug === "zara") ?? group[0]), "agent-manifest.json"), "utf8")), first), null, 2)}\n`);
    console.log(`publish folder: ${relative(ROOT, top)}  (${group.length} pages)`);
  }
}
