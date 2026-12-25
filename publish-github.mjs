// Puts the built sites on GitHub Pages. It shows what will be public and asks before it
// sends anything.
//   node publish-github.mjs --owner you              all pages under one address
//   node publish-github.mjs --owner you --two org    three demo people under you, three under
//                                                    a GitHub organisation that you own
//   add --repo name         if the repository is not called full-circle
//   add --dry-run to build and look, without sending
// It only touches the gh-pages branch of that repository.
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const flag = name => process.argv.includes(name);
const after = name => (flag(name) ? process.argv[process.argv.indexOf(name) + 1] : "");
const OWNER = after("--owner");
const ORG = after("--two");
const REPO = after("--repo") || "full-circle";
// Tests point this at folders on this computer.
const REMOTE = after("--remote") || "https://github.com/";
const FIRST = ["zara", "mei", "tomas"]; // Everybody they know is in the other half.
const SKIP = new Set(["dist", "publish", "node_modules", ".git"]);

const git = (cwd, ...args) => {
  const run = spawnSync("git", args, { cwd, encoding: "utf8", stdio: ["inherit", "pipe", "pipe"] });
  if (run.status !== 0) throw new Error(`git ${args[0]} failed:\n${run.stderr.trim()}`);
  return run.stdout.trim();
};

/** Replace one branch with the files of a folder, as a normal commit with its history. */
async function send(folder, owner, branch) {
  const url = `${REMOTE}${owner}/${REPO}.git`;
  const work = await mkdtemp(join(tmpdir(), "full-circle-"));
  git(work, "clone", "--quiet", url, ".");
  const known = git(work, "branch", "-r").split("\n").some(line => line.trim() === `origin/${branch}`);
  if (known) git(work, "checkout", "--quiet", "-B", branch, `origin/${branch}`);
  else git(work, "checkout", "--quiet", "--orphan", branch);
  for (const name of await readdir(work)) if (name !== ".git") await rm(join(work, name), { recursive: true, force: true });
  await cp(folder, work, { recursive: true });
  git(work, "add", "--all");
  if (!git(work, "status", "--porcelain")) return console.log(`${owner}/${REPO} (${branch}): nothing new`);
  git(work, "commit", "--quiet", "-m", `Publish Full Circle (${branch})`);
  git(work, "push", "--quiet", "origin", branch);
  await rm(work, { recursive: true, force: true });
  console.log(`${owner}/${REPO} (${branch}): sent`);
}

/** Stop if a private key is about to become public. The demo people's keys are meant to be. */
async function checkKeys(folder) {
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    const path = join(entry.parentPath, entry.name);
    const inside = relative(folder, path).replaceAll("\\", "/");
    if (inside.split("/").some(part => SKIP.has(part)) || entry.name === "demo-key.json" || inside === "demo-keys.json") continue;
    if (/"d"\s*:\s*"[\w-]{40,}"/.test(await readFile(path, "utf8"))) throw new Error(`${inside} holds somebody's private key. Move it out of this folder. Nothing was sent.`);
  }
}

try {
  if (!/^[A-Za-z0-9-]{1,39}$/.test(OWNER)) throw new Error("Say whose GitHub account: --owner your-name");
  if (ORG && !/^[A-Za-z0-9-]{1,39}$/.test(ORG)) throw new Error("--two needs the name of your organisation");
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(REPO)) throw new Error("--repo needs the name of the repository");
  const PEOPLE = Object.keys(JSON.parse(await readFile(join(ROOT, "origins.local.json"), "utf8")));
  const origins = Object.fromEntries(PEOPLE.map(p => [p, `https://${(ORG && !FIRST.includes(p) ? ORG : OWNER).toLowerCase()}.github.io/${REPO}/${p}/`]));
  await writeFile(join(ROOT, "origins.live.json"), `${JSON.stringify(origins, null, 2)}\n`);
  const build = spawnSync(process.execPath, ["build.mjs", "--origins", "origins.live.json", "--pages"], { cwd: ROOT, stdio: "inherit" });
  if (build.status !== 0) throw new Error("The build failed, so nothing was sent.");
  await checkKeys(ROOT);
  const friends = existsSync(join(ROOT, "friends")) ? (await readdir(join(ROOT, "friends"))).filter(f => f.endsWith(".json")).map(f => f.replace(".json", "")) : [];

  console.log(`\nThis makes these things public:
- the sites, at https://${OWNER.toLowerCase()}.github.io/${REPO}/zara/${ORG ? ` and https://${ORG.toLowerCase()}.github.io/${REPO}/` : ""}
- pages of real people: ${friends.length ? `${friends.join(", ")}. Did each of them say yes to that?` : "none"}`);
  if (flag("--dry-run")) {
    console.log("\nDry run: nothing was sent. Look in the publish folder.");
  } else {
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await ask.question('\nType "publish" to send it, or anything else to stop: ');
    ask.close();
    if (answer.trim() !== "publish") throw new Error("Stopped. Nothing was sent.");
    const site = owner => join(ROOT, "publish", `${owner.toLowerCase()}.github.io`, REPO);
    await send(site(OWNER), OWNER, "gh-pages");
    if (ORG) await send(site(ORG), ORG, "gh-pages");
    console.log(`\nFirst time only: the repository must be public. Open https://github.com/${OWNER}/${REPO}/settings/pages, choose "Deploy from a branch", "gh-pages", "/ (root)", Save.${ORG ? ` Do the same for ${ORG}/${REPO}.` : ""}\nThen wait about two minutes.`);
  }
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
