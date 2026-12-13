// Prova dell'aggiornamento: chi ha già aperto una versione vecchia deve ricevere quella nuova.
//   node strumenti/prova-aggiornamento.mjs
// Il server si comporta come GitHub Pages: i file restano nella memoria del browser per 10 minuti.
// Prima serve una versione vecchia, poi quella attuale; dopo due aperture deve vedersi la nuova.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const tipi = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${!condizione && dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const versione = readFileSync(join(radice, 'src/versione.txt'), 'utf8').trim();
const nuova = { 'index.html': readFileSync(join(radice, 'index.html'), 'utf8'), 'sw.js': readFileSync(join(radice, 'sw.js'), 'utf8') };
// La versione vecchia: le stesse pagine, con un altro numero e un'altra impronta
const vecchia = {
  'index.html': nuova['index.html'].replaceAll(`Versione ${versione}`, 'Versione 0.0.1'),
  'sw.js': nuova['sw.js'].replace(/menabo-[0-9a-f]+/, 'menabo-vecchia'),
};
let servite = vecchia;

const server = createServer(async (req, res) => {
  let percorso = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (percorso.endsWith('/')) percorso += 'index.html';
  const nome = percorso.slice(1);
  const intestazioni = (f) => ({ 'content-type': tipi[extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
  if (servite[nome]) { res.writeHead(200, intestazioni(nome)).end(servite[nome]); return; }
  try { res.writeHead(200, intestazioni(nome)).end(await readFile(join(radice, nome))); } catch { res.writeHead(404).end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const contesto = await browser.newContext();
// Senza "route": con le richieste intercettate, Playwright spegne la memoria del browser, ed è proprio lei che si prova.
// Le richieste che escono si contano dal server stesso: la pagina non deve chiedere nulla fuori.
const usciti = [];
contesto.on('request', (r) => { if (new URL(r.url()).hostname !== '127.0.0.1') usciti.push(r.url()); });
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
const versioneVista = () => pagina.evaluate(() => document.querySelector('#scheda-info .versione').textContent);
const prontoIlServiceWorker = () => pagina.evaluate(() => navigator.serviceWorker.ready.then(() => true));

await pagina.goto(url);
await prontoIlServiceWorker();
await pagina.reload();
controlla(await versioneVista() === 'Versione 0.0.1', 'prima si vede la versione vecchia', await versioneVista());

servite = nuova;
// Si riapre l'app: il browser trova il service worker nuovo, che prepara la sua copia
await pagina.reload();
// Il browser cerca il service worker nuovo qualche secondo dopo l'apertura; lo si aspetta
for (let i = 0; i < 80 && (await pagina.evaluate(() => caches.keys())).includes('menabo-vecchia'); i++) await pagina.waitForTimeout(250);
await pagina.waitForTimeout(300);
await pagina.reload();
controlla(await versioneVista() === `Versione ${versione}`, `alla seconda apertura si vede la versione nuova, ${versione}`, await versioneVista());
await pagina.reload();
controlla(await versioneVista() === `Versione ${versione}`, 'e resta quella', await versioneVista());
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
