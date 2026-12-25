// Makes a complete swap page for a new person, in their own browser.
import { h } from "./dom.js";
import { baseOf, isSite, networkOf, parseCard, readCard } from "./card.js";
import { tagOf } from "./loop.js";
import { personalFiles } from "./make-site.js";
import { zip } from "./zip.js";
import { pack } from "./invite.js";

const COLORS = { Coral: "#ff6f4e", Yellow: "#ffc629", Mint: "#4fcfa6", Pink: "#ff9ecb", Sky: "#79b4ff", Lilac: "#b9a2ff", Lime: "#b5dd45", Sand: "#e3c8a0" };
const ROWS = 3;
/** The same words match by themselves, so the form suggests common ones. */
const COMMON = ["guitar lessons", "Excel help", "Python help", "a CV check", "presentation practice", "English practice", "Urdu practice", "French practice", "a portrait photo", "video editing", "logo design", "a calculator", "a lab coat", "a calculus textbook", "a physics textbook", "a programming textbook", "clean lecture notes", "a bike repair", "laptop cleaning", "cooking lessons", "chess lessons", "football training", "a desk lamp", "a drawing set"];
const $ = selector => document.querySelector(selector);
const form = $("#form");
// An invitation link: somebody else hosts the page, so there is nothing to upload.
// make.html?host=Sam&at=https://.../full-circle/&knows=https://.../full-circle/sam/
const query = new URLSearchParams(location.search);
const invite = query.get("host") && query.get("at") ? { host: query.get("host").slice(0, 40), at: query.get("at"), knows: query.get("knows") } : null;
let old = null; // The owner's present card, when this page already belongs to a real person.

/** "a calculus textbook" -> "calculus-textbook". Longer wishes get no tag on purpose. */
export function autoTag(title) {
  const words = title.trim().replace(/^(a|an|the|some|my)\s+/i, "");
  return words.split(/\s+/).length <= 4 ? tagOf(words) : "";
}

/** Pick a picture from the words, so a friend on a phone does not have to. */
export function guessArt(title) {
  const words = [["book", /book|notes?|novel|paper|guide|كتاب|کتاب/i], ["pencil", /essay|proof|writ|letter|cv|resume|assignment|draw/i], ["guitar", /guitar|music|sing|piano|drum/i], ["bike", /bike|cycl|ride|lift/i], ["camera", /photo|camera|video|portrait/i], ["speech", /speak|practice|language|english|urdu|spanish|arabic|talk|presentation/i], ["food", /cook|food|cake|biryani|chai|lunch|bak/i], ["code", /cod|program|python|java|web|app|excel|laptop|comput|debug/i], ["plant", /plant|garden/i], ["tool", /fix|repair|tool|assembl/i]];
  return words.find(([, pattern]) => pattern.test(title))?.[0] ?? "box";
}

function itemRow(side, i, item = {}, open = true) {
  return h("div", { class: "row", hidden: !open },
    h("input", { type: "text", name: `${side}-title-${i}`, maxlength: 90, value: item.title, list: "common", placeholder: side === "gives" ? ["guitar lessons", "a bike repair", ""][i] : ["a calculus textbook", "Spanish practice", ""][i], "aria-label": `${side === "gives" ? "Thing I give" : "Thing I need"} ${i + 1}`, required: i === 0 }),
    side === "gives" ? h("input", { type: "text", name: `${side}-note-${i}`, maxlength: 160, value: item.note, placeholder: "a detail, if you like", "aria-label": `Detail ${i + 1}` }) : null);
}

function fill(card) {
  const first = invite ? Math.floor(Math.random() * Object.keys(COLORS).length) : 4;
  if (!$("#common")) form.append(h("datalist", { id: "common" }, COMMON.map(value => h("option", { value }))));
  $("#colors").replaceChildren(...Object.entries(COLORS).map(([name, color], i) => h("label", { style: { "--c": color } },
    h("input", { type: "radio", name: "color", value: color, checked: card ? card.color === color : i === first }), h("span", {}, name))));
  for (const side of ["gives", "needs"]) {
    const rows = Array.from({ length: ROWS }, (_, i) => itemRow(side, i, card?.[side][i], i === 0 || Boolean(card?.[side][i])));
    const add = h("button", { type: "button", class: "text add", onclick: () => {
      const next = rows.find(row => row.hidden);
      next.hidden = false;
      next.querySelector("input").focus();
      add.hidden = !rows.some(row => row.hidden);
    } }, side === "gives" ? "Add another thing I can give" : "Add another thing I need");
    $(`#${side}`).replaceChildren(...rows, add);
  }
  $("#knows").replaceChildren(...Array.from({ length: ROWS }, (_, i) => h("input", { type: "url", name: `knows-${i}`, value: card?.knows[i] ? baseOf(card.knows[i].site) : null, placeholder: i ? "" : "https://a-friend.pages.dev/", "aria-label": `Page ${i + 1}` })));
  if (card) {
    form.elements.name.value = card.name;
    form.elements.about.value = card.about ?? "";
    form.elements.address.value = baseOf(card.site);
  }
}

function address(value) {
  const url = new URL(value.trim());
  url.search = url.hash = "";
  url.pathname = url.pathname.replace(/[^/]*\.html$/, "");
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.href;
}

/** Read a friend's page to get its exact network URL and their name. */
async function friend(value) {
  const base = address(value);
  let names;
  try {
    const manifest = await (await fetch(new URL("agent-manifest.json", base), { credentials: "omit", redirect: "error", signal: AbortSignal.timeout(10000) })).json();
    names = manifest.networks.map(network => network.name);
  } catch { throw new Error(`${base} did not answer like a swap page. Check the address, or leave it out.`); }
  const card = await readCard(base + names[0]);
  return { site: card.site, name: card.name };
}

async function collect() {
  const data = new FormData(form);
  const items = side => Array.from({ length: ROWS }, (_, i) => i).flatMap(i => {
    const title = data.get(`${side}-title-${i}`).trim();
    if (!title) return [];
    const tag = autoTag(title);
    const note = data.get(`${side}-note-${i}`)?.trim();
    return [{ id: `${side}-${i + 1}`, title, ...(tag ? { tag } : {}), art: guessArt(title), ...(note ? { note } : {}) }];
  });
  const name = data.get("name").trim();
  const slug = old ? networkOf(old.site).replace(/_swaps$/, "") : name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20) || "my";
  const site = invite ? `${address(invite.at)}${slug}/${slug}_swaps` : `${address(data.get("address"))}${slug}_swaps`;
  if (!isSite(site)) throw new Error("Your address must start with https://");
  const friends = invite ? [invite.knows].filter(Boolean) : [0, 1, 2].map(i => data.get(`knows-${i}`)?.trim()).filter(Boolean);
  const knows = await Promise.all(friends.map(friend));

  // The key stays the same when somebody edits their own page, so old letters stay valid.
  let secret = null;
  let publicKey = old?.key;
  if (!old) {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const { kty, crv, x, y, d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
    secret = { kty, crv, x, y, d };
    publicKey = { kty, crv, x, y };
  }
  return { person: { slug, name, color: data.get("color"), about: data.get("about").trim(), gives: items("gives"), needs: items("needs"), knows, site, publicKey, demo: false }, secret };
}

async function build(person) {
  const shared = await (await fetch("shared-files.json")).json();
  const files = new Map();
  for (const [path, text] of Object.entries(personalFiles(person))) files.set(path, new TextEncoder().encode(text));
  parseCard(JSON.parse(new TextDecoder().decode(files.get("swap-card.json"))), person.site); // The same check other pages do.
  await Promise.all(shared.map(async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Could not copy ${path}. Reload and try again.`);
    files.set(path, new Uint8Array(await response.arrayBuffer()));
  }));
  files.set("shared-files.json", new TextEncoder().encode(`${JSON.stringify(shared)}\n`));
  return zip(new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1))));
}

const download = (blob, name, label, cls) => h("a", { class: cls, href: URL.createObjectURL(blob), download: name }, label);

form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector(".go");
  $("#problem").textContent = "";
  button.disabled = true;
  button.textContent = "Making it…";
  try {
    const { person, secret } = await collect();
    if (invite) return await sendToHost(person, secret);
    const site = await build(person);
    const keyFile = secret && new Blob([JSON.stringify({ note: `This key signs as ${person.name}. Keep it, and never put it on your website.`, key: secret }, null, 2)], { type: "application/json" });
    const result = $("#result");
    result.replaceChildren(
      h("h2", { id: "result-title", tabindex: "-1" }, `${person.name}, your page is ready.`),
      h("div", { class: "row" }, download(site, `${person.slug}-swap-page.zip`, "Download my page", "go"), keyFile ? download(keyFile, `${person.slug}-key.json`, "Download my key", "button") : null),
      h("ol", { class: "steps" },
        h("li", {}, `Unzip the page and put the files online at ${baseOf(person.site)}. Cloudflare Pages and Netlify read its _headers file, which lets other pages read your card. GitHub Pages works too.`),
        secret ? h("li", {}, "Keep the key file to yourself. Do not put it online. The first time you say yes to a loop, your page asks for it once.") : h("li", {}, "Your key stays the same."),
        h("li", {}, "Ask a friend with a swap page to add your address to theirs. Then their loops can go through you.")));
    result.hidden = false;
    $("#result-title").focus();
  } catch (error) {
    $("#problem").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = invite ? "Finish my page" : "Make my page";
  }
});

/** Somebody else hosts the page: hand over a short text with public things only. */
async function sendToHost(person, secret) {
  const text = `Here is my Full Circle page.\n${await pack(person)}`;
  // The page will live at this same address, so this browser can keep the key for it.
  const here = new URL(person.site).origin === location.origin;
  if (here) try { localStorage.setItem(`full-circle:key:${person.site}`, JSON.stringify(secret)); } catch { /* The file still works. */ }
  const box = h("textarea", { readonly: true, rows: 4, "aria-label": `Text for ${invite.host}` }, text);
  const status = h("p", { class: "hint", role: "status" });
  const send = async () => {
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      status.textContent = `Copied. Paste it in a message to ${invite.host}.`;
    } catch (error) {
      if (error.name !== "AbortError") { box.select(); status.textContent = "Copy the text above and send it."; }
    }
  };
  const keyFile = new Blob([JSON.stringify({ note: `This key signs as ${person.name}. Keep it, and send it to nobody.`, key: secret }, null, 2)], { type: "application/json" });
  const result = $("#result");
  result.replaceChildren(
    h("h2", { id: "result-title", tabindex: "-1" }, `One more step, ${person.name}.`),
    h("p", {}, `Send this text to ${invite.host}. It holds only what everybody will see on your page.`), box,
    h("div", { class: "row" }, h("button", { class: "go", type: "button", onclick: send }, `Send it to ${invite.host}`)), status,
    h("ol", { class: "steps" },
      h("li", {}, `${invite.host} tells you when your page is online at ${baseOf(person.site)}.`),
      h("li", {}, here ? "Open it in this same browser on this same phone. It already knows your key, so you can say yes or no." : "Save your key now. Your page asks for it once."),
      h("li", {}, download(keyFile, `${person.slug}-key.json`, "Save a copy of my key"), ` in case you change phones. Send it to nobody, not even ${invite.host}.`)));
  result.hidden = false;
  $("#result-title").focus();
}

fill(null);
if (invite) {
  $("#title").textContent = "Join the circle.";
  $(".lead").textContent = `${invite.host} invited you. Say what you can give and what you need. It takes two minutes, and ${invite.host} puts your page online.`;
  for (const part of document.querySelectorAll("[data-own-host]")) part.remove();
  form.querySelector(".go").textContent = "Finish my page";
  $("#back").textContent = `Back to ${invite.host}'s page`;
}
// On a class site there is no card next to this form.
if (!invite) try {
  const raw = await (await fetch("swap-card.json")).json();
  const card = parseCard(raw, raw.site);
  $("#back").textContent = `Back to ${card.name}'s page`;
  if (!card.demo) {
    old = card;
    fill(card);
    $("#title").textContent = "Change your page.";
  }
} catch { /* The form works without it. */ }
