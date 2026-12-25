// Serves the built sites on this computer, each on its own address (its own origin),
// with the headers a real static host sends.  node serve.mjs
import http from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain" };
const origins = JSON.parse(await readFile(join(ROOT, "origins.local.json"), "utf8"));

/** Reads a _headers file: a path, then its indented headers. */
function parseHeaders(text) {
  const rules = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("/")) rules.push([line.trim(), {}]);
    else if (line.trim()) rules.at(-1)[1][line.slice(0, line.indexOf(":")).trim()] = line.slice(line.indexOf(":") + 1).trim();
  }
  return path => Object.assign({}, ...rules.filter(([rule]) => rule === path || rule === "/*").map(([, headers]) => headers));
}

export const serve = (slug, port) => serveFolder(join(ROOT, "dist", slug), port);

export async function serveFolder(folder, port) {
  const headers = parseHeaders(await readFile(join(folder, "_headers"), "utf8"));
  const server = http.createServer(async (request, response) => {
    let path = decodeURIComponent(new URL(request.url, "http://x").pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = normalize(join(folder, path));
    try {
      if (!file.startsWith(folder)) throw new Error("outside");
      const body = await readFile(file);
      response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-cache", ...headers(path) });
      response.end(body);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
    }
  });
  await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));
  return server;
}

/** Serves a publish folder the way GitHub Pages does: no _headers, CORS on every file. */
export async function servePages(folder, port) {
  const server = http.createServer(async (request, response) => {
    let path = decodeURIComponent(new URL(request.url, "http://x").pathname);
    const base = { "Access-Control-Allow-Origin": "*", "Cache-Control": "max-age=600" };
    const { stat } = await import("node:fs/promises");
    try {
      const info = await stat(join(folder, path));
      if (info.isDirectory() && !path.endsWith("/")) return response.writeHead(301, { ...base, Location: `${path}/` }).end();
      if (info.isDirectory()) path += "index.html";
      const body = await readFile(join(folder, normalize(path)));
      response.writeHead(200, { ...base, "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" }).end(body);
    } catch {
      response.writeHead(404, { "Content-Type": "text/html" }).end("Not found");
    }
  });
  await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [slug, origin] of Object.entries(origins)) {
    await serve(slug, new URL(origin).port);
    console.log(`${slug.padEnd(6)} ${origin}`);
  }
  console.log("\nStart at Zara's page. Stop with Ctrl+C.");
}
