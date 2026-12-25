// Small helpers to build the page. Text always goes in as text, never as HTML, because
// much of it comes from other people's sites.
const SVG = "http://www.w3.org/2000/svg";

function fill(node, attrs, children) {
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (name === "style" && typeof value === "object") for (const [k, v] of Object.entries(value)) node.style.setProperty(k, v);
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat(3).filter(child => child !== null && child !== undefined && child !== false));
  return node;
}

export const h = (tag, attrs, ...children) => fill(document.createElement(tag), attrs, children);
export const s = (tag, attrs, ...children) => fill(document.createElementNS(SVG, tag), attrs, children);

// Item drawings on a 64 x 64 grid. "i" is solid ink, "l" an ink line, "c" the item colour.
const ART = {
  book: [["path", "c", "M12 10h34a6 6 0 0 1 6 6v38H18a6 6 0 0 1-6-6z"], ["path", "l", "M12 48a6 6 0 0 1 6-6h34M22 20h20M22 28h13"]],
  pencil: [["path", "c", "M42 9l13 13-30 30-16 3 3-16z"], ["path", "l", "M35 16l13 13M12 39l13 13"], ["path", "i", "M9 55l1.700-8.500 6.800 6.800z"]],
  guitar: [["path", "l", "M37 27L52 12"], ["path", "i", "M48 10l6-4 6 6-4 6z"], ["path", "c", "M38 26c5 5 2 9 1 13-2 9-9 17-18 16-7-1-12-6-13-13-1-9 7-16 16-18 4-1 9-3 14 2z"], ["circle", "i", [24, 40, 5]]],
  bike: [["circle", "c", [16, 42, 11]], ["circle", "c", [48, 42, 11]], ["path", "l", "M16 42l9-18h17l6 18M25 24l8 18h-17M33 42l10-18M20 18h9M42 24l-2-7h7"]],
  camera: [["path", "c", "M8 20h12l4-7h16l4 7h12v32H8z"], ["circle", "i", [32, 35, 10]], ["circle", "c", [32, 35, 4]], ["path", "l", "M47 27h4"]],
  speech: [["path", "c", "M8 10h36v24H24l-9 9v-9H8z"], ["path", "c", "M50 24h6v22h-6v8l-9-8H27v-6h23z"], ["path", "l", "M16 19h20M16 26h12"]],
  food: [["path", "c", "M8 32h48c0 13-9 21-24 21S8 45 8 32z"], ["path", "l", "M22 24c-4-5 4-7 0-13M34 24c-4-5 4-7 0-13M46 24c-4-5 4-7 0-13"]],
  code: [["path", "c", "M7 12h50v40H7z"], ["path", "l", "M7 22h50M24 30l-7 6 7 6M40 30l7 6-7 6"]],
  plant: [["path", "c", "M18 38h28l-4 18H22z"], ["path", "l", "M32 38V20"], ["path", "c", "M32 24C20 24 16 16 16 8c10 0 16 6 16 16zM32 30c0-10 6-15 16-15 0 9-6 15-16 15z"]],
  tool: [["path", "c", "M40 8a14 14 0 0 1 14 18L30 50a7 7 0 0 1-10-10l24-24z"], ["path", "l", "M10 54l12-12"], ["circle", "i", [25, 45, 3]]],
  what: [["path", "l", "M22 24c0-14 21-14 21 0 0 9-11 8-11 18"], ["circle", "i", [32, 53, 3.5]]],
  box: [["path", "c", "M10 20l22-10 22 10v26L32 56 10 46z"], ["path", "l", "M10 20l22 10 22-10M32 30v26"]],
};
export const ART_NAMES = Object.keys(ART).filter(name => name !== "what");

/** The shapes of one drawing, for use inside another SVG. */
export function artShapes(name) {
  return (ART[name] ?? ART.box).map(([tag, kind, data]) => tag === "circle"
    ? s("circle", { class: `art-${kind}`, cx: data[0], cy: data[1], r: data[2] })
    : s("path", { class: `art-${kind}`, d: data }));
}

export const art = (name, color, cls = "art") => s("svg", { class: cls, viewBox: "0 0 64 64", "aria-hidden": "true", style: { "--c": color } }, artShapes(name));

/** "Bilal", "Bilal and Hana", "Bilal, Hana and Mei" */
export function list(words) {
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const count = n => NUMBERS[n] ?? String(n);
export const host = site => new URL(site).host;
/** The address people see: the host, and the folder when a site is not at the root. */
export const place = site => {
  const url = new URL(site);
  return url.host + url.pathname.slice(0, url.pathname.lastIndexOf("/"));
};
