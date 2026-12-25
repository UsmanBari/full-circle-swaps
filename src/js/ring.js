// The ring: everybody read so far on one circle. Before a loop exists it shows who could
// give what to whom. With a loop, the hand-offs become the circle itself: dashed while a
// person has not answered, solid once their signed yes is checked.
import { s, artShapes } from "./dom.js";

const C = 300;
const R = 208;
const NODE = 47;
const at = (angle, r = R) => [C + r * Math.cos(angle), C + r * Math.sin(angle)];

function arc(from, to) {
  const [x1, y1] = at(from);
  const [x2, y2] = at(to);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${R} ${R} 0 ${to - from > Math.PI ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export class Ring {
  constructor(svg) {
    this.svg = svg;
    svg.setAttribute("viewBox", "0 0 600 600");
    this.track = s("circle", { class: "ring-track", cx: C, cy: C, r: R });
    this.lines = s("g");
    this.nodes = s("g");
    this.items = s("g");
    this.center = s("g", { class: "ring-center" });
    svg.append(this.track, this.lines, this.nodes, this.items, this.center);
    this.people = new Map();
    this.shape = "";
  }

  /**
   * @param people {site, name, color, no, ghost} in ring order, the page's owner first. A
   *               ghost is somebody whose card nobody has read yet
   * @param hands  {from, to, color, art, yes} between those people
   * @param loop   true when the hands close the circle
   * @param center up to two lines of text
   * @param done   true when everybody's yes is in, so everybody has their thing
   * @param arrive set when that has just happened: the things travel, and this runs at the end
   */
  show({ people, hands = [], loop = false, center = [], done = false, arrive = null, sealed = false, label = "" }) {
    cancelAnimationFrame(this.frame);
    this.svg.setAttribute("aria-label", label);
    this.svg.classList.toggle("is-done", done);
    const angles = new Map(people.map((p, i) => [p.site, -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(people.length, 1)]));

    for (const [site, node] of this.people) {
      if (!angles.has(site)) {
        node.classList.add("is-gone");
        this.people.delete(site);
        setTimeout(() => node.remove(), 500);
      }
    }
    for (const person of people) {
      const [x, y] = at(angles.get(person.site));
      let node = this.people.get(person.site);
      if (!node) {
        const short = person.name.length > 9 ? `${person.name.slice(0, 8)}…` : person.name;
        const size = Math.min(24, 74 / (short.length * 0.74));
        node = s("g", { class: "ring-node", style: { transform: `translate(${C}px, ${C}px) scale(0)` } },
          s("circle", { class: "ring-face", r: NODE }),
          s("text", { "text-anchor": "middle", dy: "0.36em", "font-size": size }, short),
          s("g", { class: "ring-no", transform: "translate(34 -34)" }, s("circle", { r: 19 }), s("path", { d: "M-7 -7L7 7M7 -7L-7 7" })));
        this.nodes.append(node);
        this.people.set(person.site, node);
        node.getBoundingClientRect(); // Start the move from the middle.
      }
      node.style.setProperty("--c", person.color);
      node.classList.toggle("is-ghost", Boolean(person.ghost));
      node.classList.toggle("is-no", Boolean(person.no));
      node.style.transform = `translate(${x}px, ${y}px) scale(1)`;
    }

    const shape = JSON.stringify([people.map(p => p.site), hands.map(hand => [hand.from, hand.to]), loop]);
    const moved = shape !== this.shape;
    this.shape = shape;
    this.lines.replaceChildren();
    this.items.replaceChildren();
    const movers = [];
    hands.forEach((hand, i) => {
      const from = angles.get(hand.from);
      let to = angles.get(hand.to);
      const wait = { "--wait": `${moved ? 250 + i * 160 : 0}ms` };
      if (loop) {
        while (to <= from) to += Math.PI * 2;
        const gap = (NODE + 11) / R;
        const line = s("path", { class: `ring-arc${hand.yes ? " is-yes" : ""}${moved ? " is-new" : ""}`, d: arc(from + gap, to - gap - 0.09), stroke: hand.color, pathLength: hand.yes ? 1 : null, style: wait });
        const tip = to - gap - 0.05;
        const [tx, ty] = at(tip);
        const head = s("path", { class: `ring-head${moved ? " is-new" : ""}`, d: "M-15 -19L13 0L-15 19Z", fill: hand.color, transform: `translate(${tx} ${ty}) rotate(${(tip * 180) / Math.PI + 87})`, style: wait });
        this.lines.append(line, head);
        const mid = (from + to) / 2;
        const item = s("g", { class: `ring-item${moved ? " is-new" : ""}` }, s("g", { style: wait },
          s("circle", { r: 35 }),
          s("g", { transform: "translate(-22 -22) scale(.69)", style: { "--c": hand.color } }, artShapes(hand.art))));
        const place = angle => {
          const [x, y] = at(angle);
          item.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        };
        place(mid);
        movers.push({ place, mid, end: to - (NODE + 36) / R });
        this.items.append(item);
      } else {
        const [x1, y1] = at(from);
        const [x2, y2] = at(to);
        const length = Math.hypot(x2 - x1, y2 - y1) || 1;
        const cut = NODE + 13;
        const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
        const [sx, sy, ex, ey] = [x1 + ux * cut, y1 + uy * cut, x2 - ux * cut, y2 - uy * cut];
        // Bend each line to its own side, so two lines between the same people never overlap.
        const [mx, my] = [(sx + ex) / 2 - uy * 26, (sy + ey) / 2 + ux * 26];
        const turn = (Math.atan2(ey - my, ex - mx) * 180) / Math.PI;
        this.lines.append(
          s("path", { class: `ring-could${moved ? " is-new" : ""}`, d: `M${sx} ${sy}Q${mx} ${my} ${ex} ${ey}`, stroke: hand.color, pathLength: 1, style: wait }),
          s("path", { class: `ring-head${moved ? " is-new" : ""}`, d: "M-15 -9L4 0L-15 9Z", fill: hand.color, transform: `translate(${ex} ${ey}) rotate(${turn})`, style: wait }));
      }
    });

    if (sealed) {
      this.center.replaceChildren(s("g", { class: "ring-letter" },
        s("rect", { x: 130, y: 190, width: 340, height: 230, rx: 18 }),
        s("path", { d: "M138 204L300 330L462 204" }),
        s("circle", { cx: 300, cy: 322, r: 34 }),
        s("path", { class: "ring-seal", d: "M300 306a16 16 0 1 1-13 6.500" })));
      return;
    }
    this.say(center);
    this.svg.classList.toggle("is-full", done && !arrive);
    if (done && !arrive) for (const { place, end } of movers) place(end);
    if (arrive) this.deliver(movers, () => { this.svg.classList.add("is-full"); arrive(); });
  }

  /** The words in the middle. */
  say(center) {
    this.center.replaceChildren(...center.map((line, i) => s("text", { class: i ? "ring-small" : "ring-big", x: C, y: C + (center.length > 1 ? (i ? 34 : 0) : 12), "text-anchor": "middle" }, line)));
  }

  /** Move every thing along its arc, from the person who gives it to the one who gets it. */
  deliver(movers, arrived) {
    const began = performance.now() + 500;
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - began) / 1700));
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      for (const { place, mid, end } of movers) place(mid + (end - mid) * eased);
      if (t < 1) this.frame = requestAnimationFrame(step);
      else arrived();
    };
    this.frame = requestAnimationFrame(step);
  }
}
