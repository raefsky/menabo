// Un piccolo server per le prove: serve la cartella del repository su 127.0.0.1.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const tipi = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

export function servi(porta = 0) {
  const server = createServer(async (req, res) => {
    let percorso = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (percorso.endsWith('/')) percorso += 'index.html';
    const file = normalize(join(radice, percorso));
    if (!file.startsWith(radice)) { res.writeHead(403).end(); return; }
    try {
      const dati = await readFile(file);
      res.writeHead(200, { 'content-type': tipi[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(dati);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((ok) => server.listen(porta, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await servi(Number(process.argv[2]) || 8080);
  console.log(`Menabò su ${url}`);
}
