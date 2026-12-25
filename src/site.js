// Starts the page, then the assistant. The page never waits for the assistant.
import { page, ready } from "./js/page.js";
import { h } from "./js/dom.js";
import { guardChat } from "./js/guard.js";

const status = document.querySelector("#assistant-status");

/** Show an agent's yes or no in the page's own words before it is signed. */
function review(standard, items) {
  const [item] = items;
  if (items.some(i => i.action === "answer_letter" && i.origin === location.origin)) {
    if (items.length > 1) throw new Error("Nothing ran. A yes or no needs its own question, so ask for it on its own.");
    const refusal = page.refusal(item.arguments.letter_id);
    if (refusal) throw new Error(refusal);
    if (page.turn.saidNo) throw new Error("The visitor said no. Do not ask again until they write a new message.");
    const yes = item.arguments.answer === "yes";
    return page.dialog({
      slowYes: true,
      title: yes ? `Sign yes as ${page.me.name}?` : `Sign no as ${page.me.name}?`,
      content: [h("p", {}, yes ? "It counts only when everybody in this loop says yes:" : "This stops the loop for everybody:"), h("p", { class: "small" }, "The AI is asking. Only you can answer."), page.handList(page.letter.hands)],
      yes: yes ? "Sign yes" : "Sign no", no: "Don't sign",
    }).then(sure => {
      page.turn.saidNo = !sure;
      return sure;
    });
  }
  return standard(items);
}

async function startAssistant() {
  // On a class site, the shared files are one folder above the person's own.
  const base = new URL("./", location.href).href;
  const { boot } = await import("./runtime/index.js");
  const { engine } = await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", import.meta.url).href });
  const standard = engine.onActionConfirm;
  engine.onActionConfirm = items => review(standard, items);
  const { runAgentManual } = await import("./runtime/runner.js");
  guardChat(engine, page, runAgentManual);
  const needsKey = !engine.byokKey || engine.byokKey === "demo";
  status.textContent = needsKey ? "To talk to the agent, add your own AI key under AI model settings." : "The agent is ready.";
  // Keyboard users must be able to scroll the chat.
  document.querySelector("#ns-msgs")?.setAttribute("tabindex", "0");
  const first = document.querySelector("#ns-msgs .ns-msg.bot");
  if (first && needsKey) first.textContent = `Add an AI key above and I can talk. Until then, the buttons at the top of the page do everything.`;
  if (first && !needsKey) first.textContent = `I speak for ${page.me.name}. Ask what ${page.me.name} gives or needs, or say “find me a circle”.`;
}

try {
  await ready;
} catch (error) {
  document.querySelector("#body").textContent = "This page could not read its own swap card. Please reload.";
  console.error(error);
}
try {
  await startAssistant();
} catch (error) {
  status.textContent = "The assistant could not load. Everything above still works.";
  console.error(error);
}
