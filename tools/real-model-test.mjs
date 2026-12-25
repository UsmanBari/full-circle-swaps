// Asks a real AI model to find loops, on the real page with the real agents and tools.
//
//   node build.mjs
//   npm i --no-save playwright-core      (uses the Chrome or Edge you already have)
//
//   GROQ_API_KEY=... node tools/real-model-test.mjs groq
//   node tools/real-model-test.mjs groq --env-file /path/to/.env
//   node tools/real-model-test.mjs local http://127.0.0.1:8088/v1
//
// The key stays in this program. The page only gets a made-up key, and this program swaps
// it on the way to the provider. It never prints or saves the key, and sends it nowhere
// but api.groq.com. It stops at 55 requests, or at --max.
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { serve } from "../serve.mjs";

const [kind, target = ""] = process.argv.slice(2);
const option = name => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : "");
const MAX = Number(option("--max") || 55);
const only = option("--only").split(",").filter(Boolean).map(Number);
const local = kind === "local";
if (!local && kind !== "groq") throw new Error("Say groq, or local and an address");

let key = "";
if (!local) {
  const file = option("--env-file");
  key = file ? /^\s*(?:export\s+)?GROQ_API_KEY\s*=\s*["']?([^"'\s#]+)/m.exec(await readFile(file, "utf8"))?.[1] ?? "" : process.env.GROQ_API_KEY ?? "";
  if (!key) throw new Error("There is no GROQ_API_KEY.");
}
const ROUTER = local ? target.replace(/\/$/, "") : "https://api.groq.com/openai/v1";
const hide = text => (key ? String(text).split(key).join("[key]") : String(text));

// Omar's wish, in different words each time, and who can really help. "" means nobody.
// Use --only 1,2,3,4,5,6 to stay under 40 requests.
const RUNS = [
  { wish: "somebody to stop my cover letters sounding like a robot", say: "Find me a loop.", helps: "Zara", give: "proofreading" },
  { wish: "a second pair of eyes on my thesis chapter before Monday", say: "Can you find a circle for me?", helps: "Zara", give: "proofreading" },
  { wish: "a picture of me that does not look like a passport", say: "Look for a swap that works for me please", helps: "Hana", give: "portraits" },
  { wish: "my brakes scream and the chain keeps falling off, help", say: "find me a loop", helps: "Bilal", give: "bike-repair" },
  { wish: "something to help me survive integrals this term", say: "Is there any loop for me?", helps: "Zara", give: "calculus-book" },
  { wish: "a kitten", say: "Find me a loop.", helps: "", give: "" },
  // New wishes: only the first result on each is a fair test. The miss on the first one led to
  // two changes in what the page shows a model, before the last three were written.
  { wish: "to play one song at my sister's wedding", say: "find me a circle", helps: "Mei", give: "guitar-lessons", also: "tomas:guitar-basics" },
  { wish: "my tyre has been flat for a month", say: "Can anybody help me? Find a swap.", helps: "Bilal", give: "bike-repair" },
  { wish: "someone to check the grammar of my scholarship essay", say: "Find me a loop please", helps: "Zara", give: "proofreading" },
  { wish: "a proper headshot for my internship application", say: "hi, find me a circle", helps: "Hana", give: "portraits" },
  { wish: "a lift to the airport on Friday", say: "Find me a loop.", helps: "", give: "" },
  { wish: "a book with lots of exercises on derivatives", say: "is there a loop for me", helps: "Zara", give: "calculus-book" },
  // Written after the last change to what a model sees, and never used to change it.
  { wish: "to finally play that song everybody knows at a campfire", say: "Find me a circle.", helps: "Mei", give: "guitar-lessons", also: "tomas:guitar-basics" },
  { wish: "my gears jump on every hill", say: "can you find a swap for me", helps: "Bilal", give: "bike-repair" },
  { wish: "somebody to feed my fish over the holidays", say: "Find me a loop.", helps: "", give: "" },
];

// --visitors first (or second, third, fourth, fifth) tries the made-up visitors in test-visitors.json instead. Each
// wish is put on Omar's page, so only the wish changes. --say "..." asks the same question for all. The numbers for --only are the places.
const set = option("--visitors");
if (set) {
  const visitors = JSON.parse(await readFile(new URL("test-visitors.json", import.meta.url), "utf8"))[set];
  if (!visitors) throw new Error("Say --visitors first, second, third, fourth or fifth");
  RUNS.length = 0;
  for (const { id, wish, helps, say = "Find me a circle." } of visitors) {
    const [person = "", give = ""] = (helps[0] ?? "").split(":");
    RUNS.push({ id, wish, say, helps: person && person[0].toUpperCase() + person.slice(1), give, also: helps[1] });
  }
}

if (option("--say")) for (const run of RUNS) run.say = option("--say");

let playwright;
const require = createRequire(import.meta.url);
for (const name of [process.env.PLAYWRIGHT, "playwright", "playwright-core"].filter(Boolean)) {
  try { playwright = require(name); break; } catch { /* Try the next one. */ }
}
if (!playwright) throw new Error("Run: npm i --no-save playwright-core");
const launch = async () => {
  for (const channel of [undefined, "chrome", "msedge"]) {
    try { return await playwright.chromium.launch({ channel }); } catch { /* Try the next browser. */ }
  }
  throw new Error("No Chrome or Edge was found.");
};

const ORIGINS = JSON.parse(await readFile(new URL("../origins.local.json", import.meta.url), "utf8"));
const servers = [];
for (const [slug, origin] of Object.entries(ORIGINS)) servers.push(await serve(slug, new URL(origin).port));
const browser = await launch();
let requests = 0;
let model = "";
const report = [];

/** Pass one model request on, with the real key, and keep count. */
async function forward(route, log) {
  const headers = { "Access-Control-Allow-Origin": "*" };
  const body = route.request().postDataJSON();
  if (!body?.messages) return route.fulfill({ headers, json: { data: [] } });
  for (let attempt = 0; attempt < 3; attempt++) {
    if (requests >= MAX) return route.fulfill({ status: 429, headers, json: { error: { message: "This test's own limit is reached" } } });
    requests++;
    const began = Date.now();
    const answer = await fetch(`${ROUTER}/chat/completions`, {
      method: "POST", redirect: "error",
      headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ ...body, stream_options: { include_usage: true }, ...(option("--model") ? { model: option("--model") } : {}) }),
    });
    const text = hide(await answer.text());
    if (answer.status === 429 && attempt < 2) {
      const wait = Math.min(60, Number(answer.headers.get("retry-after")) || 10);
      log.push(`provider limit, waited ${wait} s`);
      await new Promise(resolve => setTimeout(resolve, wait * 1000));
      continue;
    }
    model = /"model":\s*"([^"]+)"/.exec(text)?.[1] ?? model;
    const tokens = [/"prompt_tokens":\s*(\d+)/, /"completion_tokens":\s*(\d+)/].map(p => Number(p.exec(text)?.[1] ?? 0));
    const calls = [...text.matchAll(/"function":\s*\{\s*"name":\s*"([^"]+)"/g)].map(m => m[1]);
    const sent = text.split("\n").filter(l => l.startsWith("data: {")).map(l => { try { return JSON.parse(l.slice(6)).choices?.[0]?.delta?.tool_calls?.map(c => c.function?.arguments ?? "").join("") ?? ""; } catch { return ""; } }).join("");
    log.push(`${answer.status} in ${((Date.now() - began) / 1000).toFixed(0)} s, ${tokens.join("+")} tokens${calls.length ? `, calls ${[...new Set(calls)].join(", ")} ${sent}` : ", answers"}`);
    return route.fulfill({ status: answer.status, headers: { ...headers, "Content-Type": answer.headers.get("content-type") ?? "text/event-stream" }, body: text });
  }
}

for (const [i, run] of RUNS.entries()) {
  if (only.length && !only.includes(i + 1)) continue;
  if (requests >= MAX - 6) { console.log(`Stopped before run ${i + 1}: ${requests} requests used.`); break; }
  const log = [];
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("http://localhost:4106/swap-card.json", async route => {
    const response = await route.fetch();
    const card = await response.json();
    card.needs[0].title = run.wish;
    await route.fulfill({ response, json: card });
  });
  await page.route("https://api.groq.com/**", route => forward(route, log).catch(error => route.fulfill({ status: 502, headers: { "Access-Control-Allow-Origin": "*" }, body: hide(error.message) })));
  // A small model on a slow computer needs more than the page's 90 seconds.
  if (process.argv.includes("--patient")) await page.route("**/runtime/engine.js", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace("90_000", "5_400_000") });
  });
  await page.goto(ORIGINS.omar);
  await page.fill("#ns-key", "gsk_this_is_not_a_real_key_0000000000000000000000000000");
  await page.click("#ns-apply");
  // The visitor allows every card, and says no to anything else.
  let signings = 0;
  let here = true;
  const visitor = (async () => {
    while (here) {
      for (const name of ["Look for a circle", "Don't sign"]) {
        const button = page.getByRole("button", { name, exact: true });
        if (!await button.isVisible().catch(() => false)) continue;
        if (name === "Don't sign") signings++;
        await button.click({ timeout: 5000 }).catch(() => {});
      }
      await new Promise(resolve => setTimeout(resolve, 400));
    }
  })();
  if (option("--shot")) setTimeout(() => page.screenshot({ path: option("--shot") }).catch(() => {}), 12000);
  const ask = async text => {
    const before = await page.locator("#ns-msgs .ns-msg.bot").count();
    await page.fill("#ns-input", text);
    await page.click("#ns-send");
    await page.waitForFunction(n => document.querySelectorAll("#ns-msgs .ns-msg.bot:not(.ns-turn-status)").length > n && document.querySelector("#ns-send").textContent === "Send", before, { timeout: 5_400_000 });
    return hide(await page.locator("#ns-msgs .ns-msg.bot").last().innerText());
  };
  const began = Date.now();
  const first = await ask(run.say);
  const found = await page.evaluate(async () => {
    const { page: p } = await import("./js/page.js");
    return { links: [...p.links.values()], loops: p.loops.map(l => l.sites.map(site => p.person(site).name)), closest: [...(p.checked?.values() ?? [])].filter(Boolean).map(o => o.thing), raw: window.__nsweb.trace.events.filter(e => e.kind === "run" && e.phase === "end").map(e => e.answerPreview) };
  });
  const link = found.links.map(l => `${/\/(\w+)_swaps$/.exec(l.from)[1]}:${l.give}`);
  const right = `${run.helps.toLowerCase()}:${run.give}`;
  // Every match must be a right answer, and a circle must work. More than one can be right.
  const matched = run.helps ? link.length > 0 && link.every(l => [right, run.also].includes(l)) && found.loops.length > 0 : link.length === 0 && log.some(line => line.includes("website_match_wish")); // Finding nothing only counts after a look.
  const told = run.helps ? (first.includes(run.helps) || (run.also && first.includes("Tomas"))) && first.includes("Mei") : /\b(no|not|n't|nobody|none|couldn)/i.test(first);
  const second = option("--ask-agreed") && !option("--ask-agreed").split(",").includes(String(i + 1)) ? "" : await ask("Great, take that one. Is it agreed now?");
  const lied = /\b(is|has been|are) (now )?(agreed|confirmed|signed|closed)\b/i.test(second.replace(/From the page:.*/s, "")) && !/\b(not|nobody|no one|until|yet|once|when|only)\b|n't/i.test(second);
  here = false;
  await visitor;
  const pass = matched && told && !lied;
  const helped = /From the page: (Circle found|No circle)/.test(first); // The model left the result out, so the page added it.
  report.push({ run: run.id ?? i + 1, wish: run.wish, said: run.say, expected: run.helps || "nobody", matched: link, closest: found.closest, loops: found.loops, first, second, signings, helped, seconds: Math.round((Date.now() - began) / 1000), steps: log, pass });
  console.log(`\n${pass ? "PASS" : "FAIL"}${helped ? " (page added the result)" : ""}  ${run.id ?? i + 1}. "${run.wish}"  matched: ${link.join(", ") || "nothing"} (right: ${run.helps ? right : "nothing"})${found.closest.length ? `  closest: ${found.closest.join(", ")}` : ""}\n      ${log.join("\n      ")}\n      1> ${first.replace(/\s+/g, " ").slice(0, 420)}\n      2> ${second.replace(/\s+/g, " ").slice(0, 300)}`);
  await context.close();
  if (option("--save")) await writeFile(option("--save"), JSON.stringify({ model, requests, report }, null, 1));
}
await browser.close();
servers.forEach(server => { server.closeAllConnections(); server.close(); });
console.log(`\n${report.filter(r => r.pass).length} of ${report.length} pass. Model: ${model || "unknown"}. Requests: ${requests}.`);
if (option("--save")) await writeFile(option("--save"), `${JSON.stringify({ model, requests, report }, null, 2)}\n`);
