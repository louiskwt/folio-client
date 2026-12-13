#!/usr/bin/env node
// Serves an Expo web export with the COOP/COEP headers wa-sqlite needs.
// Usage: node scripts/serve-web.mjs  (expects dist/ from `npx expo export --platform web`)

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';

const root = resolve(process.cwd(), process.env.FOLIO_WEB_ROOT ?? 'dist');
const port = Number(process.env.PORT ?? 8080);

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

function isolate(res) {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
}

function sendFile(res, file, status = 200) {
  isolate(res);
  res.statusCode = status;
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(res);
}

function insideRoot(file) {
  const rel = relative(root, file);
  return rel !== '' && !rel.startsWith(`..${sep}`) && !rel.startsWith('..');
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = normalize(join(root, pathname));
  if (!insideRoot(file)) {
    isolate(res);
    res.statusCode = 403;
    res.end();
    return;
  }
  if (existsSync(file) && statSync(file).isFile()) {
    sendFile(res, file);
    return;
  }
  const fallback = join(root, 'index.html');
  if (existsSync(fallback)) {
    sendFile(res, fallback);
    return;
  }
  isolate(res);
  res.statusCode = 404;
  res.end('Export dist/ first: npx expo export --platform web\n');
});

server.listen(port, () => {
  console.log(`Folio web on http://localhost:${port}  root=${root}`);
});
