// The page's operations, offered to its agents as website_* tools. Each one calls the same
// method on the page object that the page's own buttons call. The rules live there.
import { page } from "./js/page.js";

const NOTHING = { type: "object", properties: {}, additionalProperties: false };
const word = (description, maxLength = 300) => ({ type: "string", minLength: 1, maxLength, description });
const inputs = (properties, required = Object.keys(properties)) => ({ type: "object", additionalProperties: false, required, properties });

const actions = [
  {
    name: "get_swap_card",
    description: "Read this person's public swap card: what they give, what they need and whose pages they know. Call it before answering about any of these.",
    effect: "read", inputSchema: NOTHING,
    execute: () => page.ownCard(),
  },
  {
    name: "get_loop_state",
    description: "Read the open letter: its id, who has signed, and whether it is agreed. Use it only for questions about signing and agreeing. It does not search: to find a loop or a swap, ask loop_finder instead.",
    effect: "read", inputSchema: NOTHING,
    execute: () => page.state(),
  },
  {
    name: "search_loops",
    description: "Find swap loops for this person. If none works, the page asks the visitor and reads more public cards by itself, so one call is enough. Returns loops, best first, each with a key. unmatched_needs are needs in plain words that code could not match; things_on_offer is what everybody gives.",
    effect: "read",
    inputSchema: inputs({ further: { type: "boolean", description: "true only when the visitor wants more loops than the ones already found." } }, []),
    timeoutMs: 300000, // The visitor may take a while to answer the page's questions.
    execute: args => page.searchLoops(args),
  },
  {
    name: "match_wish",
    description: "Decide which thing on offer, if any, does the job that a wish in plain words asks for. Fill in the fields in order. The page marks the match as made by an agent, and both people check it, so do not ask for permission. Returns the loops that now work.",
    effect: "write",
    inputSchema: inputs({
      person: word("Whose wish it is, copied from unmatched_needs."),
      need: word("The need, copied from unmatched_needs.", 40),
      kind_of_help: word("First say in plain English what kind of help the wish really asks for: which skill or object would solve it? The wish can be in any language or a mix, with spelling mistakes.", 200),
      thing: word("Then the one thing from things_on_offer that gives this kind of help or comes nearest to it, copied exactly, such as Ali/chess-lessons. Different words are fine if the help is the same. Say none if every thing is about something else."),
      fit: { type: "string", enum: ["helps", "something_else"], description: "helps: this thing would be useful for the wish, wholly or partly. something_else: it is another skill or another object than the wish asks for, such as chess lessons for somebody who wants to learn a card game. The page then asks the visitor instead of matching." },
      why: word("One short reason, which the page shows.", 160),
    }),
    execute: args => page.matchWish(args),
  },
  {
    name: "pick_loop",
    description: "Write the letter for one loop, with a key such as loop-abc123. Nobody has said yes yet, and nothing is sent. Replaces an open letter that nobody has answered.",
    effect: "write",
    inputSchema: inputs({ key: word("The loop's key, copied from the result.", 60) }),
    execute: args => page.pickLoop(args.key),
  },
  {
    name: "leave_out",
    description: "Leave one person out of the search on this page, such as somebody who said no. The visitor can bring them back on the page.",
    effect: "write",
    inputSchema: inputs({ person: word("The person's name.") }),
    execute: args => page.leaveOut(args.person),
  },
  {
    name: "answer_letter",
    description: "Sign this person's yes or no to the open letter. Call website_get_loop_state first in the same turn for the letter's id. The browser shows the visitor what they give and get, and asks them to confirm.",
    effect: "irreversible",
    inputSchema: inputs({ letter_id: word("The open letter's id from website_get_loop_state.", 60), answer: { type: "string", enum: ["yes", "no"], description: "What the visitor decided." } }),
    execute: args => page.answer(args.answer, args.letter_id),
  },
];

export const registerActions = registry => actions.forEach(action => registry.register(action));
