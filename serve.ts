import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./game', import.meta.url));
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const server = createServer((request, response) => {
  try {
    const path = resolve(root, '.' + decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname));
    if (path !== root && !path.startsWith(root + sep)) throw new Error('路径越界');
    const file = statSync(path).isDirectory() ? resolve(path, 'index.html') : path;
    response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(readFileSync(file));
  } catch {
    response.writeHead(404);
    response.end('未找到文件');
  }
});
server.listen(Number(process.env.PORT || 0), '127.0.0.1', () => {
  const address = server.address();
  if (address && typeof address !== 'string') console.log(`星潮拾音 http://127.0.0.1:${address.port}`);
});
