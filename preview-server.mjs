import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    const requestedPath = decodeURIComponent(url.pathname === '/' ? '/preview.html' : url.pathname);
    const resolved = path.resolve(root, `.${requestedPath}`);
    if (!resolved.startsWith(root + path.sep) && resolved !== root) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    const body = await fs.readFile(resolved);
    response.writeHead(200, { 'content-type': types[path.extname(resolved)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found. Run npm run render first.');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Square profile preview at http://localhost:${port}`);
});
