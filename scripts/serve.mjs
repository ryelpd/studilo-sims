#!/usr/bin/env node
// Serve dist/ locally with the same rules as deploy/nginx.conf.template:
//   /              portal
//   /<sim>         → 301 /<sim>/
//   /<sim>/...     the file if it exists, else /<sim>/index.html (SPA fallback)
// Usage: node scripts/serve.mjs [port]   (default 4300, or $PORT)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', 'dist');
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 4300);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.hdr': 'application/octet-stream',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
};

const isFile = (p) => p.startsWith(ROOT + path.sep) && fs.existsSync(p) && fs.statSync(p).isFile();

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://local');
    const rel = decodeURIComponent(url.pathname);
    let file = path.join(ROOT, rel);

    const top = rel.split('/')[1];
    if (top && !rel.slice(1).includes('/') && fs.existsSync(path.join(ROOT, top, 'index.html'))) {
      res.writeHead(301, { Location: `/${top}/${url.search}` });
      return res.end();
    }
    if (!isFile(file)) file = path.join(file, 'index.html');
    if (!isFile(file) && top && fs.existsSync(path.join(ROOT, top, 'index.html')) && !path.extname(rel)) {
      file = path.join(ROOT, top, 'index.html');
    }
    if (!isFile(file)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404');
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => console.log(`Studilo sims → http://localhost:${PORT}/`));
