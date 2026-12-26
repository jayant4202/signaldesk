// Local server with no dependencies: runs the real Worker (src/index.mjs) on Node with files from public/.
// `npx wrangler dev` runs the same code on Cloudflare's own runtime.
import './build.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const { default: worker } = await import('../src/index.mjs');
const root = fileURLToPath(new URL('../public', import.meta.url)), port = Number(process.env.PORT) || 8814;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const send = async (file, status) => new Response(await readFile(file), { status, headers: { 'content-type': types[extname(file)] || 'application/octet-stream' } });
const ASSETS = {
  async fetch(request) {
    try {
      const path = normalize(decodeURIComponent(new URL(request.url).pathname)), file = join(root, path === sep ? 'index.html' : path);
      if (!file.startsWith(root + sep)) throw new Error('outside');
      return await send(file, 200);
    } catch { return send(join(root, '404.html'), 404); }
  }
};
const env = { ...process.env, ASSETS, EVENTS_LIMIT: { limit: async () => ({ success: true }) } };

createServer(async (req, res) => {
  const chunks = [];
  try { for await (const chunk of req) chunks.push(chunk); } catch { return; } // the browser went away mid-request
  const request = new Request('http://' + req.headers.host + req.url, { method: req.method, headers: Object.entries(req.headers).filter(([, v]) => typeof v === 'string'), body: chunks.length ? Buffer.concat(chunks) : undefined });
  const response = await worker.fetch(request, env);
  res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log('Ready on http://127.0.0.1:' + port));
