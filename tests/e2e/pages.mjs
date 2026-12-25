// Proves the GitHub Pages layouts on this computer: folders instead of whole addresses, and
// only the headers that GitHub Pages sends.
//   node tests/e2e/pages.mjs            both layouts
//   node tests/e2e/pages.mjs one --keep build and serve one layout, for the official check
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { servePages } from "../../serve.mjs";

const require = createRequire(import.meta.url);
const root = new URL("../../", import.meta.url).pathname;
const only = process.argv[2];

for (const layout of ["one", "two"]) {
  if (only && only !== layout) continue;
  execFileSync(process.execPath, ["build.mjs", "--origins", `tests/origins.pages-${layout}.json`, "--pages"], { cwd: root });
  const servers = [];
  for (const port of [5201, 5202]) if (existsSync(`${root}publish/localhost_${port}`)) servers.push(await servePages(`${root}publish/localhost_${port}`, port));
  if (process.argv.includes("--keep")) { console.log(`serving layout ${layout}`); break; }

  const { chromium } = require(process.env.PLAYWRIGHT ?? "playwright");
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const press = name => page.getByRole("button", { name }).or(page.getByRole("link", { name })).first().click();
  const until = text => page.waitForFunction(t => document.querySelector("#title")?.textContent.includes(t), text);
  await page.goto("http://localhost:5201/full-circle/");
  await page.waitForURL("**/full-circle/zara/");
  await press("Find Zara's circle");
  await until("No circle yet");
  await press("Ask Mei and Tomas");
  await until("Three people. One circle.");
  await press("I'm in. Sign as Zara");
  await press("Take the letter to Bilal");
  // Folders of one address share browser storage. Bilal must still get his own envelope.
  await until("Bilal, you have a letter.");
  await press("Open the letter");
  await press("Yes, I'm in");
  await press("Take the letter to Mei");
  await until("Mei, you have a letter.");
  await press("Open the letter");
  await press("Yes, I'm in");
  await until("Full circle.");
  assert.deepEqual(errors, []);
  console.log(`ok    GitHub Pages layout with ${layout} address${layout === "two" ? "es" : ""}`);
  await browser.close();
  servers.forEach(s => { s.closeAllConnections(); s.close(); });
}
