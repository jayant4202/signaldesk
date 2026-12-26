// Local server with no dependencies: runs the real Worker (src/index.mjs) on Node with files from public/.
// `npx wrangler dev` runs the same code on Cloudflare's own runtime.
import './build.mjs';
import { createServer } from 'node:http';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const { default: worker } = await import('../src/index.mjs');
const root = fileURLToPath(new URL('../public', import.meta.url)), port = Number(process.env.PORT) || 8814;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
/* The files that may be served, listed before any request arrives. A request picks from this list and never names a path on disk. */
const files = new Map(readdirSync(root, { recursive: true }).filter(name => statSync(join(root, name)).isFile()).map(name => ['/' + name.split(sep).join('/'), join(root, name)]));
files.set('/', join(root, 'index.html'));
const send = (file, status) => new Response(readFileSync(file), { status, headers: { 'content-type': types[extname(file)] || 'application/octet-stream' } });
const ASSETS = {
  async fetch(request) {
    const file = files.get(new URL(request.url).pathname);
    return file ? send(file, 200) : send(join(root, '404.html'), 404);
  }
};
const env = { ...process.env, ASSETS, EVENTS_LIMIT: { limit: async () => ({ success: true }) } };

createServer(async (req, res) => {
  const chunks = [];
  try { for await (const chunk of req) chunks.push(chunk); } catch { return; } // the browser went away mid-request
  /* A malformed address gets a plain 400 instead of stopping the server. */
  if (!URL.canParse('http://' + req.headers.host + req.url)) return void res.writeHead(400).end();
  const request = new Request('http://' + req.headers.host + req.url, { method: req.method, headers: Object.entries(req.headers).filter(([, v]) => typeof v === 'string'), body: chunks.length ? Buffer.concat(chunks) : undefined });
  const response = await worker.fetch(request, env);
  let body = Buffer.from(await response.arrayBuffer());
  const headers = Object.fromEntries(response.headers);
  /* Compressed like Cloudflare does, so page-weight checks measure what visitors download. */
  if (/^(text|application\/json|image\/svg)/.test(headers['content-type']) && /\bgzip\b/.test(req.headers['accept-encoding'])) { body = gzipSync(body); headers['content-encoding'] = 'gzip'; }
  res.writeHead(response.status, headers).end(body);
}).listen(port, '127.0.0.1', () => console.log('Ready on http://127.0.0.1:' + port));
