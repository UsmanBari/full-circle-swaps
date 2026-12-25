// Keeps the chat honest and calm. A model can be wrong, slow or pushy. This file adds what
// the page itself knows, and limits what agents may ask for in one message.
import { h } from "./dom.js";
import { honest } from "./claims.js";
import { newTurn } from "./page.js";

const SLOW = 20000;

export function guardChat(engine, page, runAgent) {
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
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { slow = true; update(); }, SLOW);
  };
  engine.trace.addEventListener("event", ({ detail }) => {
    if (detail.kind !== "run") return;
    if (detail.phase === "start") {
      page.turn = newTurn();
      wait();
    } else if (detail.phase === "end") {
      clearTimeout(timer);
      slow = false;
      update();
    }
  });

  // Time that the visitor spends on one of this page's dialogs does not count as slow.
  let composition;
  let looked = false;
  const make = engine._makeCtx?.bind(engine);
  if (make) {
    engine._makeCtx = options => {
      const context = make(options);
      if (!options.isTop) return context;
      composition = options.composition;
      // The runtime lets a page bring its own runner. This one is the runtime's own, with one
      // step before the first agent: the page looks for a circle and tells the agent the result.
      const runner = context.externalRunner ?? runAgent;
      context.externalRunner = async (local, agent, text, ...rest) => {
        if (agent !== context.frontMan) return runner(local, agent, text, ...rest);
        const hasKey = context.apiKey && context.apiKey !== "demo";
        looked = hasKey && await page.lookFirst(request => decide(runner, local, request, rest));
        return runner(local, agent, `${text}\n\n${page.note()}`, ...rest);
      };
      return context;
    };
    page.pauseFor = async ask => {
      clearTimeout(timer);
      try {
        return await engine.askVisitor(ask, composition);
      } finally {
        wait();
      }
    };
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
    const missing = looked && !page.letter ? page.complete(text) : "";
    looked = false;
    if (removed.length || !text || missing) {
      result.text = [text, `**From the page:** ${removed.length ? "I took out a sentence that the signatures do not support. " : ""}${removed.length || !text ? page.facts() : missing}`].filter(Boolean).join("\n\n");
      const last = engine.history.at(-1);
      if (last?.role === "assistant") last.content = result.text;
    }
    return result;
  };
}

/** One step of the agent that reads wishes. Its decision is all the page needs, not its words. */
async function decide(runner, local, request, rest) {
  const network = Object.create(local.network);
  network.getAgentSpec = name => ({ ...local.network.getAgentSpec(name), max_steps: 1 });
  try {
    // With no parent span, the chat does not report this inner step as a failed agent.
    await runner({ ...local, network }, "loop_finder", request, undefined, ...rest.slice(1));
  } catch (error) {
    if (!/used all 1 of its steps|step limit/i.test(error.message)) throw error;
  }
}

/** Say in plain words what went wrong and what to do. */
export function plain(error) {
  const text = String(error?.message ?? error);
  if (/failed to fetch|networkerror|load failed|couldn.t connect to the ai router/i.test(text)) return new Error("The AI provider could not be reached. Check your internet, or pick another provider in AI model settings. The page above still works.");
  if (/deadline|90 ?s|timed? ?out|took too long/i.test(text)) return new Error("The AI took too long, so this message was stopped. Nothing was signed by it. Try again, or use the buttons above.");
  return error;
}
