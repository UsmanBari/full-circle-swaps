// Keeps the chat honest and calm. A model can be wrong, slow or pushy. This file adds what
// the page itself knows, and limits what agents may ask for in one message.
import { h } from "./dom.js";
import { honest } from "./claims.js";
import { newTurn } from "./page.js";

const SLOW = 20000;

export function guardChat(engine, page) {
  const chat = document.querySelector("#ns-msgs");
  const line = h("span", {});
  const strip = h("p", { class: "facts", role: "status" }, h("strong", {}, "What is true now: "), line);
  chat.after(strip);
  let slow = false;
  const update = () => {
    line.textContent = page.facts() + (slow ? " The AI is slow. It stops by itself after 90 seconds, and the page above works without it." : " The AI can be wrong. The page writes this line itself, from the signatures.");
    strip.classList.toggle("is-agreed", page.check?.state === "closed" && Boolean(page.letter));
  };
  page.onchange = update;
  update();

  let timer;
  engine.trace.addEventListener("event", ({ detail }) => {
    if (detail.kind !== "run") return;
    if (detail.phase === "start") {
      page.turn = newTurn();
      timer = setTimeout(() => { slow = true; update(); }, SLOW);
    } else if (detail.phase === "end") {
      clearTimeout(timer);
      slow = false;
      update();
    }
  });

  // Time that the visitor spends on one of this page's dialogs does not count as slow.
  let composition;
  const make = engine._makeCtx?.bind(engine);
  if (make) {
    engine._makeCtx = options => {
      if (options.isTop) composition = options.composition;
      return make(options);
    };
    page.pauseFor = ask => engine.askVisitor(ask, composition);
  }

  // Check every answer before the chat shows it or the model can read it again.
  const run = engine.runTurn.bind(engine);
  engine.runTurn = async (...args) => {
    let result;
    try {
      result = await run(...args);
    } catch (error) {
      throw plain(error);
    }
    const { text, removed } = honest(result.text, page.truth());
    if (removed.length || !text) {
      result.text = [text, `**From the page:** ${removed.length ? "I took out a sentence that the signatures do not support. " : ""}${page.facts()}`].filter(Boolean).join("\n\n");
      const last = engine.history.at(-1);
      if (last?.role === "assistant") last.content = result.text;
    }
    return result;
  };
}

/** Say in plain words what went wrong and what to do. */
export function plain(error) {
  const text = String(error?.message ?? error);
  if (/failed to fetch|networkerror|load failed|couldn.t connect to the ai router/i.test(text)) return new Error("The AI provider could not be reached. Check your internet, or pick another provider in AI model settings. The page above still works.");
  if (/deadline|90 ?s|timed? ?out|took too long/i.test(text)) return new Error("The AI took too long, so this message was stopped. Nothing was signed by it. Try again, or use the buttons above.");
  return error;
}
