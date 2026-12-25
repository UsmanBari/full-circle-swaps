// A class starts its own circle, from the first click to the last signature, with six
// made-up students in six separate browsers.
//   node build.mjs && node tests/e2e/class.mjs
//   node tests/e2e/class.mjs --keep     leaves the class site running, for the official check
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve, serveFolder } from "../../serve.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const PORT = 5301;
const HOME = `http://localhost:${PORT}/`;
// No two of them can swap directly.
const STUDENTS = [
  ["Sana", "Excel help", "a calculator"],
  ["Daniyal", "a calculator", "presentation practice"],
  ["Ivy", "presentation practice", "a desk lamp"],
  ["Rafay", "a desk lamp", "Excel help"],
  ["Noa", "chess lessons", "somebody who can explain recursion slowly"],
  ["Kashif", "clean lecture notes", "chess lessons"],
];

const browser = await chromium.launch();
const errors = [];
async function phone(options = { viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true }) {
  const page = await (await browser.newContext({ acceptDownloads: true, ...options })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => message.type() === "error" && !/favicon/.test(message.text()) && errors.push(message.text()));
  await page.addInitScript(() => { navigator.share = undefined; });
  return page;
}
const press = (page, name) => page.getByRole("button", { name }).or(page.getByRole("link", { name })).first().click();
const until = (page, text) => page.waitForFunction(t => document.querySelector("#title").textContent.includes(t), text);
const folder = await mkdtemp(join(tmpdir(), "class-"));
let site;
/** Put a downloaded zip "online": unzip it over the old files, as an upload does. */
async function upload(page, button) {
  const [download] = await Promise.all([page.waitForEvent("download"), press(page, button)]);
  if (site) { site.closeAllConnections(); site.close(); }
  await rm(folder, { recursive: true, force: true });
  execFileSync("unzip", ["-q", await download.path(), "-d", folder]);
  site = await serveFolder(folder, PORT);
}

// 1. Sana gets the starter site from the demo and puts it online.
const demo = await serve("zara", 4101);
const sana = await phone({ viewport: { width: 1280, height: 800 } });
await sana.goto("http://localhost:4101/class.html");
await sana.getByLabel("Your class").fill("CS 3B");
await sana.getByLabel("Your first name").fill("Sana");
await upload(sana, "Download the starter site");
demo.closeAllConnections();
demo.close();
await sana.goto(HOME);
await until(sana, "CS 3B, what can you give?");
const link = /http\S+/.exec(await sana.locator(".message").innerText())[0];

// 2. Everybody fills in the form on their own phone and sends one text back.
const phones = new Map();
async function join_(name, gives, needs) {
  const page = await phone();
  await page.goto(link);
  await until(page, "Join the circle.");
  await page.fill("[name=name]", name);
  await page.fill("[name=gives-title-0]", gives);
  await page.fill("[name=needs-title-0]", needs);
  await press(page, "Finish my page");
  return { page, text: await page.locator("#result textarea").inputValue() };
}
const texts = [];
for (const student of STUDENTS) {
  const { page, text } = await join_(...student);
  phones.set(student[0], page);
  texts.push(`[25/12, 10:0${texts.length}] ${student[0]}: ${text}`);
}

// 3. Sana pastes the whole chat, with a broken text and a second Ivy in it.
const { text: twin } = await join_("Ivy", "a lab coat", "a calculator");
await sana.getByLabel("Texts from your class").fill([...texts, "lol nice", twin, texts[0].slice(0, -30)].join("\n"));
await sana.locator("[role=alert] li").nth(1).waitFor();
const wrong = await sana.locator("[role=alert]").innerText();
assert.match(wrong, /Two people are called Ivy/);
assert.match(wrong, /damaged/);
await sana.getByLabel("Texts from your class").fill(texts.join("\n"));
await sana.waitForFunction(() => /Six people: Sana, Daniyal/.test(document.querySelector(".who").innerText) && !document.querySelector("[role=alert]").innerText);
assert.match(await sana.locator(".who").innerText(), /One circle works already\. The shortest: .*Sana gives Rafay Excel help/s);
await sana.reload();
await sana.locator(".who", { hasText: "Six people" }).waitFor(); // The box survives a reload.
await upload(sana, "Download the full site");
console.log(`ok    the class site: ${(await readdir(folder, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).length} files for ${STUDENTS.length} people`);

// 4. Everybody finds the page of their own. Rafay looks for his circle and signs with his own key.
const rafay = phones.get("Rafay");
await rafay.goto(HOME);
await press(rafay, "Rafay");
await until(rafay, "I need yours.");
await press(rafay, "Find Rafay's circle");
await until(rafay, "Four people. One circle.");
await press(rafay, "I'm in. Sign as Rafay");
await until(rafay, "turn");
let at = rafay;
for (const [i, name] of ["Ivy", "Daniyal", "Sana"].entries()) {
  const page = phones.get(name);
  const next = await at.getByRole("link", { name: `Take the letter to ${name}` }).getAttribute("href");
  await page.goto(next);
  await until(page, `${name}, you have a letter.`);
  await press(page, "Open the letter");
  await press(page, "Yes, I'm in");
  if (i < 2) await until(page, "turn");
  at = page;
}
await until(at, "Full circle.");

// 5. A wish in plain words waits for a person. And nobody else's phone can sign for Noa.
const noa = phones.get("Noa");
await noa.goto(`${HOME}noa/`);
await press(noa, "Find Noa's circle");
await until(noa, "No circle today.");
assert.match(await noa.locator("#body").innerText(), /somebody who can explain recursion slowly/);
await noa.locator(".wish select").first().selectOption({ label: "Kashif: clean lecture notes" });
await press(noa, "That would do it");
await until(noa, "Two people. One circle.");
await sana.goto(`${HOME}rafay/`);
await press(sana, "Find Rafay's circle");
await until(sana, "One circle.");
assert.equal(await sana.getByRole("button", { name: /I'm in/ }).count(), 0);
assert.match(await sana.locator("#body").innerText(), /Only Rafay can say yes here/);
assert.deepEqual(errors, []);
console.log("ok    six made-up students, one circle of four, signed with their own keys");
await browser.close();
if (process.argv.includes("--keep")) console.log(`running at ${HOME}`);
else { site.closeAllConnections(); site.close(); await rm(folder, { recursive: true, force: true }); }
