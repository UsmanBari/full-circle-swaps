# swap-card/1

A small public file that says what one person gives, what they need, and whose pages they know. Any website can publish one. It takes no server and no account.

## Where it is

Next to `agent-manifest.json`, which names it:

```json
{ "networks": [{ "name": "zara_swaps", "...": "..." }], "swap_card": "./swap-card.json" }
```

`swap_card` is an extra field, not part of the Open Agentic Web spec. Serve both files with `Access-Control-Allow-Origin: *`.

## What is in it

```json
{
  "format": "swap-card/1",
  "site": "https://zara.example/zara_swaps",
  "name": "Zara",
  "color": "#ff6f4e",
  "about": "Third-year maths.",
  "key": { "kty": "EC", "crv": "P-256", "x": "...", "y": "..." },
  "gives": [{ "id": "calculus-book", "title": "a calculus textbook", "tag": "calculus-textbook", "note": "Second edition." }],
  "needs": [{ "id": "guitar", "title": "guitar lessons", "tag": "guitar-lessons" }],
  "knows": [{ "site": "https://bilal.example/bilal_swaps", "name": "Bilal" }]
}
```

| Field | Rule |
| --- | --- |
| `site` | The person's network URL, as in section 3.2 of the spec. A reader refuses a card that names another page as its own |
| `key` | The public half of an ECDSA P-256 key. A card with a private `d` is refused |
| `gives`, `needs` | At most 12 each. `id` is lower-case letters, digits and "-". The first need matters most |
| `tag` | Optional. Two equal tags are a match for code. Without a tag, a person or an agent has to read it |
| `knows` | At most 30 pages. This is the only way that anybody is found |

A reader treats every word in a card as untrusted text, asks the visitor before it contacts a new address, and follows no redirect.

## The letter

A proposed circle travels as `#letter=...` at the end of a page's address: JSON, packed with deflate, then base64url. Everything after `#` stays in the browser and is not sent to the host.

- The letter's id is the SHA-256 of its terms: who gives what to whom, who wrote it, and until when.
- Each answer is `yes` or `no`, signed over that id, the person's site and the time.
- The circle is closed only when every person's yes checks out against the key on that person's own card, and every thing is still on offer.

The code is in `src/js/card.js`, `src/js/letter.js` and `src/js/loop.js`. None of them needs the rest of this project.
