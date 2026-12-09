import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const experiment = dirname(fileURLToPath(import.meta.url));
const portfolioBuild = resolve(experiment, '../../dist');
const port = Number(process.argv[2] ?? 5198);
const contentTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };

const server = createServer(async (request, response) => {
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname === '/rnd01') {
      response.writeHead(302, { Location: '/rnd01/' }).end();
      return;
    }
    const demo = pathname.startsWith('/rnd01/');
    const root = demo ? experiment : portfolioBuild;
    const relative = (demo ? pathname.slice(7) : pathname.slice(1)) || 'index.html';
    const file = resolve(root, relative);
    const extension = extname(file);
    const allowedExperiment = /^(index\.html|style\.css|[\w-]+\.mjs|media[/\\][\w./\\-]+)$/.test(relative);
    if (!file.startsWith(root + sep) || (demo && !allowedExperiment)) {
      response.writeHead(404).end();
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) {
      response.writeHead(404).end();
      return;
    }
    const headers = {
      'Content-Type': contentTypes[extension] ?? 'application/octet-stream',
      'Cache-Control': extension === '.html' || extension === '.json' ? 'no-cache' : 'public, max-age=3600',
      'Accept-Ranges': 'bytes',
    };
    const range = request.headers.range;
    let start = 0;
    let end = info.size - 1;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || !(match[1] || match[2])) {
        response.writeHead(416, { 'Content-Range': 'bytes */' + info.size }).end();
        return;
      }
      if (match[1]) {
        start = Number(match[1]);
        if (match[2]) end = Math.min(end, Number(match[2]));
      } else {
        start = Math.max(0, info.size - Number(match[2]));
      }
      if (end < start) {
        response.writeHead(416, { 'Content-Range': 'bytes */' + info.size }).end();
        return;
      }
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size;
    }
    headers['Content-Length'] = end - start + 1;
    response.writeHead(range ? 206 : 200, headers);
    if (request.method === 'HEAD') response.end();
    else {
      const source = createReadStream(file, { start, end });
      response.on('close', () => source.destroy());
      source.on('error', () => response.destroy());
      source.pipe(response);
    }
  } catch {
    if (!response.headersSent) response.writeHead(404).end();
    else response.destroy();
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('RND01 browser preview at http://127.0.0.1:' + port + '/rnd01/');
});
