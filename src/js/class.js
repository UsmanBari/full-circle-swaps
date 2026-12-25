// A swap circle for a class. One student runs it, and needs only a free place for static files.
//   1. This page gives them a small starter site.
//   2. Once it is online, the same page on their own address is the class page. It has the
//      link for the class, and it takes the texts that the class sends back.
//   3. It makes the full site: one page for each person, each with their own agents.
// Nothing is sent anywhere. Everybody's key stays in their own browser.
import { h, count, list } from "./dom.js";
import { baseOf, parseCard } from "./card.js";
import { findLoops } from "./loop.js";
import { personalFiles, swapCard, CLASS_HEADERS } from "./make-site.js";
import { INVITE, readInvite } from "./invite.js";
import { zip } from "./zip.js";

export const MAX_CLASS = 40;
const LINKS = 3;
const bytes = text => new TextEncoder().encode(text);
const json = value => bytes(`${JSON.stringify(value, null, 2)}\n`);

/** Everybody's page links to the next three people and the three before. So no page lists the whole class. */
export function neighbours(people, i) {
  const near = new Set();
  for (let step = 1; step <= LINKS; step++) for (const j of [i + step, i - step]) near.add((j + people.length * step) % people.length);
  near.delete(i);
  return [...near].map(j => ({ site: people[j].site, name: people[j].name }));
}

/** A person's page uses the class site's shared files, one folder up. */
export function personPage(template, shared) {
  // "Make your own" goes to the class page, which has the right link for this class.
  return template.replaceAll('href="make.html"', 'href="../"').replaceAll('href="class.html"', 'href="../"').replace("Make your own<", "Class page<").replace(' class="wide">For a class<', ' hidden>Class page<').replace(/\b(href|src)="([^":#]+)"/g, (whole, attribute, path) => (shared.includes(path) ? `${attribute}="../${path}"` : whole));
}

/** All files of a class site. @param read Reads one shared file as bytes. */
export async function classFiles({ name, host, people }, shared, template, read) {
  const files = new Map();
  await Promise.all(shared.map(async path => files.set(path, await read(path))));
  files.set("index.html", bytes(new TextDecoder().decode(files.get("class.html")).replace('class="for-class"', 'class="for-class is-online"')));
  files.set("page.html", bytes(template));
  files.set("shared-files.json", json(shared));
  files.set("_headers", bytes(CLASS_HEADERS));
  files.set(".nojekyll", bytes(""));
  files.set("theme.css", bytes(":root { --me: #b5dd45; }\n"));
  files.set("class.json", json({ name, host, people: people.map(p => ({ name: p.name, site: p.site })) }));
  people.forEach((person, i) => {
    const full = { ...person, knows: neighbours(people, i), demo: false };
    parseCard(JSON.parse(JSON.stringify(swapCard(full))), full.site); // The same check that other pages do.
    const put = (path, body) => files.set(`${person.slug}/${path}`, body);
    for (const [path, body] of Object.entries(personalFiles(full))) if (path !== "_headers" && path !== ".nojekyll") put(path, bytes(body));
    put("index.html", bytes(personPage(template, shared)));
    put("site-actions.js", bytes('export { registerActions } from "../site-actions.js";\n'));
    put("bridge/action-bridge.html", files.get("bridge/action-bridge.html"));
    put("bridge/bridge-actions.js", files.get("bridge/bridge-actions.js"));
    put("runtime/action-bridge.js", bytes('import "../../runtime/action-bridge.js";\n'));
  });
  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** The circles that work now, each once. */
export function circles(people) {
  const cards = people.map((p, i) => ({ ...p, knows: neighbours(people, i) }));
  const seen = new Map();
  for (const { site } of cards) for (const loop of findLoops({ cards, start: site })) seen.set([...loop.sites].sort().join(), loop);
  return [...seen.values()].sort((a, b) => a.sites.length - b.sites.length);
}

/* ---------- The page ---------- */

const read = async path => {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Could not read ${path}. Reload and try again.`);
  return new Uint8Array(await response.arrayBuffer());
};
const readText = async path => new TextDecoder().decode(await read(path));

async function site(info, template) {
  // The big optional runner is not used on a static site, so a class does not carry it.
  const skip = path => path === "index.html" || path === "page.html" || path.startsWith("runtime/generated/agent-runner");
  const shared = JSON.parse(await readText("shared-files.json")).filter(path => !skip(path));
  return zip(await classFiles(info, shared, await readText(template), read));
}

function save(blob, name) {
  const link = h("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(link);
  link.click();
  link.remove();
}

const main = () => document.querySelector("#main");
const step = (number, title, ...content) => h("li", { class: "panel" }, h("h2", {}, h("span", { class: "number", "aria-hidden": "true" }, number), title), content);

/** On anybody's page: hand over the starter site. */
function startView() {
  const problem = h("p", { role: "alert" });
  const name = h("input", { type: "text", maxlength: 40, required: true, placeholder: "CS 3B" });
  const host = h("input", { type: "text", maxlength: 40, required: true, placeholder: "First name only" });
  const done = h("p", { role: "status" });
  const form = h("form", { onsubmit: async event => {
    event.preventDefault();
    problem.textContent = "";
    try {
      save(await site({ name: name.value.trim(), host: host.value.trim(), people: [] }, "index.html"), "class-circle.zip");
      done.textContent = "Downloaded: class-circle.zip";
    } catch (error) { problem.textContent = error.message; }
  } }, h("label", {}, "Your class", name), h("label", {}, "Your first name", host), h("button", { class: "go" }, "Download the starter site"), done, problem);
  main().append(
    h("p", { class: "lead" }, "Everybody gets a small page of their own. The pages find who can swap with whom, in circles of three or more. One student sets it up in a few minutes, and the others need only a phone."),
    h("ol", { class: "class-steps" },
      step("1", "Get the starter site", form),
      step("2", "Put it online", h("p", {}, "Upload the zip to a free host for static files that keeps its address, for example Cloudflare Pages (“Upload assets”). You need a free account there. The address it gives you is your class page.")),
      step("3", "Send the link to your class", h("p", {}, "Your class page has the link, and tells you the rest. Each person fills in what they give and need, and sends you a short text. You paste the texts, download the full site and upload it once more."))),
    h("p", { class: "small" }, "Pages are public: a first name, what a person gives and what they need. Ask before you add somebody. No phone numbers, no money and no exam answers."));
}

/** On the class's own address: the link, the texts and the full site. */
async function classView(info) {
  const here = new URL("./", location.href).href;
  const slot = `full-circle:class:${here}`;
  const people = new Map();
  for (const { site: address } of info.people) {
    try {
      const card = parseCard(JSON.parse(await readText(`${new URL(baseOf(address)).pathname}swap-card.json`)), address);
      people.set(card.site, { slug: baseOf(card.site).split("/").at(-2), ...card, publicKey: card.key, online: true });
    } catch { /* A page that is gone is left out. */ }
  }
  let kept = "";
  try { kept = localStorage.getItem(slot) ?? ""; } catch { /* It works without. */ }

  const link = `${here}make.html?host=${encodeURIComponent(info.host)}&at=${encodeURIComponent(here)}`;
  const copied = h("span", { role: "status" });
  const text = `Our class has a swap circle. Say what you can give and what you need. 1 minute, no account: ${link}`;
  const share = h("button", { class: "go", onclick: async () => {
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      copied.textContent = "Copied. Paste it in your class chat.";
    } catch (error) { if (error.name !== "AbortError") copied.textContent = "Copy the link by hand."; }
  } }, "Copy the message");

  const who = h("div", { class: "who", role: "status" });
  const problems = h("ul", { role: "alert" });
  const box = h("textarea", { rows: 4, "aria-label": "Texts from your class", placeholder: `${INVITE}…` }, kept);
  const make = h("button", { class: "go", onclick: async () => {
    make.disabled = true;
    try {
      save(await site({ ...info, people: [...people.values()] }, "page.html"), "class-circle.zip");
      done.textContent = "Downloaded: class-circle.zip. Upload it in the same place as before. Then everybody opens their own page from the list here.";
    } catch (error) { done.textContent = error.message; }
    make.disabled = false;
  } }, "Download the full site");
  const done = h("p", { role: "status" });

  const update = async () => {
    const wrong = [];
    for (const [address, p] of people) if (!p.online) people.delete(address);
    for (const part of box.value.match(new RegExp(`${INVITE}[\\w-]+`, "g")) ?? []) {
      try {
        const person = await readInvite(part);
        const other = people.get(person.site);
        if (!person.site.startsWith(here)) throw new Error(`${person.name}'s page was made for a different address.`);
        if (other && other.publicKey.x !== person.publicKey.x && !other.online) throw new Error(`Two people are called ${person.name}. Ask one of them to do it again with a longer name.`);
        if (people.size >= MAX_CLASS && !other) throw new Error(`A class page holds ${MAX_CLASS} people.`);
        people.set(person.site, person);
      } catch (error) { wrong.push(error.message); }
    }
    try { localStorage.setItem(slot, box.value); } catch { /* It works without. */ }
    problems.replaceChildren(...[...new Set(wrong)].map(message => h("li", {}, message)));
    const all = [...people.values()];
    const found = all.length > 1 ? circles(all) : [];
    const fresh = all.filter(p => !p.online).length;
    who.replaceChildren(
      h("p", {}, h("strong", {}, all.length ? `${count(all.length)} ${all.length === 1 ? "person" : "people"}: ` : "Nobody yet. "), all.length ? h("span", {}, all.flatMap((p, i) => [i ? ", " : "", p.online ? h("a", { href: baseOf(p.site) }, p.name) : p.name])) : "Start with your own page: open the link above yourself."),
      all.length > 1 ? h("p", {}, found.length ? `${found.length === 1 ? "One circle works" : `${count(found.length)} circles work`} already. The shortest: ${list(found[0].hands.map(hand => `${people.get(hand.from).name} gives ${people.get(hand.to).name} ${hand.give.title}`))}.` : "No circle with the same words yet. More people help. Wishes in other words can be matched on each page.") : "");
    make.disabled = !fresh;
  };
  let timer;
  box.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(update, 200); });

  document.title = `${info.name}: a swap circle`;
  document.querySelector("#title").textContent = `${info.name}, what can you give?`;
  const mine = [...people.values()];
  main().append(
    h("p", { class: "lead" }, "Everybody here has a small page of their own. Open yours and press the big button. It looks for a swap that works for three people or more."),
    mine.length ? h("nav", { class: "members", "aria-label": "Pages" }, mine.map(p => h("a", { href: baseOf(p.site), style: { "--c": p.color } }, p.name))) : null,
    h("div", { class: "row" }, h("a", { class: mine.length ? "button" : "go", href: link }, mine.length ? "Add my page" : "Make the first page")),
    h("details", { class: "host", open: !mine.length },
      h("summary", {}, `For ${info.host}, who runs this page`),
      h("ol", { class: "class-steps" },
        step("1", "Send this to your class", h("p", { class: "message" }, text), h("div", { class: "row" }, share, copied)),
        step("2", "Paste the texts you get back", h("p", {}, "One or many, also whole chat messages. Only you see this box. It stays in this browser."), box, problems, who),
        step("3", "Put everybody online", make, done))));
  await update();
}

if (globalThis.document?.body?.classList.contains("for-class")) {
  let info = null;
  if (document.body.classList.contains("is-online")) try { info = JSON.parse(await readText("class.json")); } catch { /* Then it is only the page that starts a class. */ }
  if (typeof info?.name === "string" && Array.isArray(info.people)) await classView({ name: info.name.slice(0, 40), host: String(info.host ?? "me").slice(0, 40), people: info.people.slice(0, MAX_CLASS) });
  else startView();
}
