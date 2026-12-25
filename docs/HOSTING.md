# Put it online

The sites are plain files. Any static host works if other sites may read `agent-manifest.json`, `<name>_swaps.network.json`, `links.json` and `swap-card.json`. That needs the header `Access-Control-Allow-Origin: *`. GitHub Pages sends it on every file. Cloudflare Pages and Netlify read it from the `_headers` file in each folder.

## The demo on GitHub Pages

1. Make a public repository called `full-circle`. For another name, add `--repo that-name` in step 2.
2. Run `node publish-github.mjs --owner your-name`. It builds, shows what becomes public, and asks first.
3. In the repository: **Settings**, **Pages**, **Deploy from a branch**, **gh-pages**, **/ (root)**, **Save**.

One GitHub account is one web address, with a folder for each person. A browser then sees one site, so the challenge's runtime shows no consent card between two people. To give the demo two real addresses, make a free GitHub organisation with its own `full-circle` repository and add `--two your-org`. Zara, Mei and Tomas know only Bilal, Hana and Omar, and the other way round, so every friendship then crosses from one address to the other.

## Another host

Write the addresses in a file like `origins.local.json`, run `node build.mjs --origins that-file.json`, and upload each folder in `dist`.

## A class

Open **For a class** on any page (`class.html`). It needs no tools:

1. Download the starter site and upload the zip to a static host. Cloudflare Pages takes a zip of up to 1,000 files ("Upload assets"), and a class of 40 makes about 630. You need a free account there.
2. Open your new address. It has a message with a link for your class.
3. Each person fills in the form on their phone and sends you a short text. Paste all the texts into the box. The page shows who is in and which circles already work.
4. Download the full site and upload it in the same place.

Each person's key stays in their own browser. Everybody has their own page, agent network and card, and links to six classmates. GitHub Pages works too, but its upload form takes only 100 files at a time, so use Git there.

We tested this from start to finish with six made-up students in six browsers, on a local server. We have not tried it on Cloudflare itself.

## Pages for people without a host

You can host a page for somebody who has none. They need only a phone.

1. Send them `https://your-address/zara/make.html?host=YOUR-NAME&at=https://your-address/&knows=https://your-address/your-page/`.
2. They fill in the form and send you the text it makes. It holds only what their page will show. Their key stays in their own browser.
3. Run `node friends.mjs add "full-circle-page:..."`, then publish again.

Ask first: their first name and what they give and need become public.

## Check it

Run the challenge's own check on the live address of each page:

```shell
node conformance/check_site.mjs https://your-address/zara/
```
