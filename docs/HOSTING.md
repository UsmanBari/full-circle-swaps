# Put it online

The sites are plain files. Any static host works if other sites may read `agent-manifest.json`, `<name>_swaps.network.json`, `links.json` and `swap-card.json`. That needs the header `Access-Control-Allow-Origin: *`. GitHub Pages sends it on every file. Cloudflare Pages and Netlify read it from the `_headers` file in each folder.

## The demo on GitHub Pages

1. Make a public repository called `full-circle`. For another name, add `--repo that-name` in step 2.
2. Run `node publish-github.mjs --owner your-name`. It builds, shows what becomes public, and asks first.
3. In the repository: **Settings**, **Pages**, **Deploy from a branch**, **gh-pages**, **/ (root)**, **Save**.

One GitHub account is one web address, with a folder for each person. A browser then sees one site, so the challenge's runtime shows no consent card between two people. To give the demo two real addresses, make a free GitHub organisation with its own `full-circle` repository and add `--two your-org`. Zara, Mei and Tomas know only Bilal, Hana and Omar, and the other way round, so every friendship then crosses from one address to the other.

## Another host

Write the addresses in a file like `origins.local.json`, run `node build.mjs --origins that-file.json`, and upload each folder in `dist`.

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
