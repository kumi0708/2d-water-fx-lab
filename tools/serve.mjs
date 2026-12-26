// docs/ をそのまま配るだけの小さなサーバー
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../docs/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg' };
export const serve = port => new Promise(done => {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try {
      const body = await readFile(join(root, path.endsWith('/') ? path + 'index.html' : path));
      res.writeHead(200, { 'content-type': types[extname(path)] ?? 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  server.listen(port, '127.0.0.1', () => done(server));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +(process.env.PORT ?? 8000);
  await serve(port);
  console.log(`http://127.0.0.1:${port}/`);
}
