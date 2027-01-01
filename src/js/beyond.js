// When no circle gives somebody what they need, the page can look past the people it knows.
// Rayo is another team's search engine for websites with agents. It shares its search with
// every site, so this works without an AI key: Rayo's own page answers from its own address,
// in a hidden frame, and gets nothing but the words that the visitor sees and sends.
import { isSite, baseOf } from "./card.js";

export const RAYO = { site: "https://akshit9162.github.io/rayo/rayo", name: "Rayo", tool: "rayo_rayo", page: "https://akshit9162.github.io/rayo/" };
const SHOWN = 3;
/** Words that Rayo had answers for, offered when the visitor's own words find nothing. */
export const EXAMPLE = "borrow tools";

/** "a bike repair" -> "bike repair": what to look for, in the words of the card. */
export const searchWords = title => title.replace(/^(an?|the|some|somebody|someone)\s+/i, "").slice(0, 120);

const line = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, " ").trim().slice(0, max);

/**
 * Keep only sites that match every word. Rayo also returns near misses, and a wrong tip
 * wastes somebody's time. Its answer is another site's data, so nothing else is kept.
 */
export function goodMatches(answer, own = []) {
  const list = Array.isArray(answer?.results) ? answer.results : [];
  return list
    .filter(r => r && isSite(r.networkUrl) && r.coverage === 1 && r.cover === 1 && !own.includes(r.networkUrl))
    .slice(0, SHOWN)
    .map(r => ({ url: baseOf(r.networkUrl), name: line(r.name, 80) || new URL(r.networkUrl).host, about: line(r.description, 200) }));
}

/** Ask Rayo. Call this only after the visitor has seen its address and the words. */
export async function askRayo(words, own) {
  const { ActionBridgeClient } = await import("../runtime/action-transport.js");
  const bridge = new ActionBridgeClient(`${RAYO.page}bridge/action-bridge.html`, RAYO.name);
  try {
    await bridge.connect();
    const answer = await bridge.request("execute", { name: "search_agentic_web", args: { query: words, limit: 8 }, requestId: crypto.randomUUID(), slyData: {} });
    return goodMatches(answer?.result ?? answer, own);
  } finally { bridge.dispose(); }
}
