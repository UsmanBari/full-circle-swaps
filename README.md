# Full Circle

**I need yours, you need hers, she needs mine.**

Each person has a small website of their own. It says what they can give and what they need. Full Circle finds circles of swaps between those websites, so that everybody gives once and gets once. There is no money, no marketplace, no account and no server.

![A closed circle](docs/3-full-circle.png)

## Try it

**Live:** https://usmanbari.github.io/full-circle-swaps/ is Zara's page. No AI key is needed.

Or on your own computer, with Node.js 22 or newer:

```shell
npm start
```

Open http://localhost:4101/.

1. **Find Zara's circle.** The page asks Bilal's and Hana's pages. Nobody fits yet, so it goes on to the people they know. With Mei there is a circle of three.
2. **Sign as Zara**, then take the letter to Bilal's page, then to Mei's. Say yes on each.

To see a repair, say **no** as Mei and take the letter back to Zara. Her page finds a circle of four that keeps Bilal.

## Why a circle

A direct swap needs one person who has what you want and also wants what you have. In the demo, none of the 15 pairs of people fits. Circles still work.

Circles of swaps are not a new idea. Kidney exchanges and board game "math trades" use them. But they need an organiser in the middle who sees everybody's list. Here, each site knows only its owner's friends, and the circle is found by following links from site to site, like an old webring.

## How it works

The code calls a circle a *loop*.

| Part | What it does | Where |
| --- | --- | --- |
| Swap card | A small public JSON file: what I give, what I need, whose pages I know, and my public key. The format is `swap-card/1`. | `src/js/card.js` |
| Circle finder | Plain code. It finds every circle of up to six people through one person, and repairs a circle after a no. | `src/js/loop.js` |
| Letter | One proposed circle that travels inside a link. Each person signs yes or no on their own site with their own key. | `src/js/letter.js` |
| Agents | Two for each site. One speaks for the person and can ask friends' agents. The other works with the circle finder and reads wishes that code cannot match. | `src/js/make-site.js` |
| Beyond the circle | When nobody fits, the page can ask Rayo, another team's search engine for websites with agents. | `src/js/beyond.js` |
| Make your own page | A form that builds a whole site, in the browser, as a zip. | `src/make.html` |
| For a class | One student sets up pages for a whole class, with no tools and no server. | `src/class.html` |

### What the AI does, and what it does not do

- **Code** finds the circles, checks signatures and decides whether a circle is closed.
- **Agents** talk, ask other people's agents, and match things written in different words. Omar needs "somebody to stop my cover letters sounding like a robot". Code cannot match that with Zara's "sharp eye for essays". An agent can, and so can the visitor by hand. The page marks each such match.
- **People** decide. An agent cannot sign: the browser shows the whole circle and asks first.

Without a key, everything except the chat works. The search, the six sites and the signatures are real in that mode. The lines under "What the pages said" are written by code from the public cards, and the page says so.

### When no circle works

People are not the only ones with something to offer. Under **Look beyond Zara's friends**, the page asks [Rayo](https://akshit9162.github.io/rayo/), a search engine for websites with agents that another team in the challenge made. Ask it for "bike repair" and it finds a repair café's site.

- It needs no AI key. Rayo's own page answers from its own address, in a hidden frame.
- Nothing is sent before you press the button, and then only the words you see.
- Rayo also returns near misses. The page shows only sites that match every word, at most three, as plain text, and says that it has not checked them.
- If Rayo is down, the rest of the page works as before.

### The rules of a letter

- It is closed only when every person's signed yes checks out against the key on that person's own site.
- A yes counts for one exact circle. After a repair, everybody is asked again.
- It breaks if somebody changes it, if a signature is false, or if a thing has left its owner's card.
- It runs out after 7 days.

## The Open Agentic Web spec

Every site conforms on its own. The official Stage 1 check (`conformance/check_site.mjs`) gives **PASS** for all six, on the live pages and on this computer, for the pages of a class, and for the short start address. No key was set, so it skipped its one real model request.

| Spec | Here |
| --- | --- |
| §2 Portable network | `<name>_swaps.network.json`: two agents, data only |
| §3.1 Browser runtime | The challenge's own runtime, unmodified |
| §3.1 Site actions | Seven actions. Signing is `irreversible` and always asks |
| §3.2 Loading a peer | Friends' networks are tools, each after a consent card |
| §3.2 Another team's site | [Rayo](https://akshit9162.github.io/rayo/), on its own address. The agent asks its network after a consent card. The page asks its shared search without a key, when the visitor presses the button |
| §3.2 Consent before contact | The page names the first cards it reads and says that it goes on to the people they know. It starts only after a yes |
| §4 Bring your own key | Otari by default. Any provider that allows browser calls works |
| §5 Untrusted input | Other people's cards and letters are checked, cut to size and shown only as text |

Two notes. When several people share one address, the challenge's runtime shows no consent card between them, because the browser sees one site. And one yes covers up to 24 cards, for the visit in that tab.

### When the AI is wrong, slow or pushy

- Before an answer is shown, code compares it with the signatures and takes out sentences that claim a deal that does not exist (`src/js/claims.js`). It reads English. For any other language, there is the line under the chat, which always says what is really agreed.
- An agent can ask for a signature, but only a person can press the button. After a no, it cannot ask again until the visitor writes a new message.
- The page looks for a circle itself before the agent answers, and gives it the result with the visitor's message (`src/js/guard.js`). If an answer leaves the circle out, the page adds it.
- When nothing on offer fits a wish, the page says so. If something comes close, the page names it and asks the visitor, and does not make the match itself.
- An agent may match at most five things for one message. Each match is marked and can be removed.
- A wrong key, a used-up key, a dead connection and an answer that takes over 90 seconds each give a plain message. The rest of the page keeps working.

## Tests

```shell
npm test                        # 39 tests: circles, repair, cards, letters, false claims, class links, looking beyond
node build.mjs                  # builds all six sites and runs the official build check
npm i --no-save playwright && npx playwright install chromium
node tests/e2e/run.mjs          # 27 tests in a real browser (stop "npm start" first)
node tests/e2e/pages.mjs        # the same circle in both GitHub Pages layouts
node tests/e2e/class.mjs        # six made-up students start a class circle, start to finish
```

The circle finder is compared with a slow full search on 300 random towns. In the browser tests, a script plays the AI model, also as a liar and as a pushy one. They prove the wiring, not how well a real model behaves.

### With a real model

`tools/real-model-test.mjs` asks a real model to find a circle on the real page. We wrote 48 **made-up test visitors** in `tools/test-visitors.json`. None of them is a real person or a real user. Their wishes have typos, Roman Urdu, figures of speech ("my essay has no brakes") and 16 things that nobody in the demo can give. Each set was written before any wish in it was tried. The visitor's wish is put on Omar's page, and the model has to pick the right thing, or find that nothing fits.

All of this ran on 24 and 25 December 2026 with a small open model (Qwen3.5-4B, 4-bit) on two processor cores.

| Made-up visitors | What was tested | Right on the first try |
| --- | --- | --- |
| First set, 12 | The page as it was | 12 of 12 |
| Second set, 6 | A stricter version, made to stop forced matches | **3 of 6** |
| Third set, 12 | A version that also names the closest thing, and asks | 12 of 12 |
| Fourth set, 6 | Vague questions, such as "any luck for me today?" | **0 of 6** |
| Fifth set, 12 | New vague questions, such as "yo". Now the page itself looks for the circle before the agent speaks | 11 of 12 |

- The stricter version refused good matches, so we dropped it.
- With vague questions, the agent used to talk about the card and not search. Better instructions only brought it to 2 of 6. So we moved the search out of the agent's hands: the page looks first, and the agent tells the result. A message now takes two requests to the model. It was five or six.
- The one miss in the fifth set: "my saddle keeps sliding down while i ride". The model wanted "a saddle repair" and did not see that a bike repair covers it. The page said that nothing fits.
- A larger model (Qwen3.5-9B) got 3 of 6 on the fourth set, before the page looked first. It was too slow on this computer for the other sets. No large hosted model has been tested yet.
- Before these visitors we used 15 other wishes while building: 13 were right on the first try.
- No model signed anything, and we saw no false "it is agreed" reach the visitor. Models do mix up names now and then when they retell a circle: 3 of 12 answers in the first set, 1 of 12 in the fifth. The line under the chat gives the names straight from the page.

**Asking Rayo, 1 January 2027.** Ten new questions, such as "koi aur sikha sakta hai guitar?" (can anybody else teach guitar?), went to three hosted models: gpt-oss-20b, gpt-oss-120b and qwen3.8-27b. Five of them should lead to Rayo and five should not. The models chose right in all 28 answers, and 2 more calls hit a rate limit. Before we changed the wording they were right in 12 of 18. This tested only that first choice, outside the browser. The fourth set has not been run on a hosted model.

These numbers are small, and one demo with six people is an easy place to search. They show that the wiring works with a real model. They do not show how it does with hundreds of offers.

```shell
npm i --no-save playwright-core     # uses the Chrome or Edge you already have
GROQ_API_KEY=... node tools/real-model-test.mjs groq
node tools/real-model-test.mjs local http://127.0.0.1:8088/v1 --patient --visitors fifth
```

## How much a circle helps

`node tools/why-circles.mjs` runs the same circle finder on 200 made-up campuses. With 30 students, 40 kinds of things, and two gives and two needs each, 26% could swap directly, 56% with up to three people and 80% with up to four. The wishes are random, so this shows the idea and is not a forecast.

## More

- `docs/FORMAT.md`: the swap card and the letter, for your own site
- `docs/HOSTING.md`: put it online, also for a class or for friends who have no host

## Limits

- A signature proves that somebody with the key said yes. It does not prove that they will turn up. Meet, and hand things over on the same day.
- There is no shared record. The same person could sign two letters for one book. Each person has to keep track of what they promised.
- A letter's link shows the names and things in that circle to anybody who has the link.
- Cards are public. Do not put a phone number or an address on one.
- The six people in the demo are made up. Their keys are in `demo-keys.json` and on their sites on purpose, so that you can play all of them and an open letter still works after an update. A real person's key stays in their own browser and key file.

## Licence

MIT for this project's own code. The challenge's runtime in `vendor/` stays under Apache 2.0 and the fonts under the SIL Open Font License. See `NOTICE`.
