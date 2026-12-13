// Prova della tappa 18b: i volti, la parte importante e la disposizione del collage.
//   node strumenti/prova-composizione.mjs
// Usa otto foto disegnate dal codice: tre con dei visi (uno, tre, uno) e cinque senza.
// Controlla che i volti si trovino e non si taglino mai, che il foglio sia coperto,
// che la pagina non si blocchi, che il modello dei volti venga solo da Menabò e resti per l'uso senza rete.
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviVisi } from './visi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const { server, url } = await servi();
const browser = await chromium.launch();
const errori = [];
const usciti = [];
const richiesteModello = [];

async function nuovaPagina({ calmo = false, senzaModello = false } = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: calmo ? 'reduce' : 'no-preference' });
  await contesto.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== '127.0.0.1') { usciti.push(u.href); return route.abort(); }
    if (u.pathname.includes('/modelli/')) {
      richiesteModello.push(u.pathname);
      if (senzaModello) return route.fulfill({ status: 404, body: '' });
    }
    return route.continue();
  });
  await contesto.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Visi', { create: true });
  });
  const pagina = await contesto.newPage();
  pagina.on('pageerror', (e) => errori.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await pagina.goto(url);
  return { contesto, pagina };
}

const scriviFoto = (pagina) => scriviVisi(pagina);
const impronte = (pagina) => pagina.evaluate(async () => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Visi');
  const out = {};
  for await (const [nome, h] of d.entries()) {
    if (h.kind !== 'file') continue;
    const b = await (await h.getFile()).arrayBuffer();
    out[nome] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  return out;
});

// Apre il tavolo luminoso con tutte le otto foto nel collage
async function componiTutte(pagina) {
  await pagina.click('#cmd-apri-grande');
  await pagina.waitForSelector('.miniatura[data-indice="7"]', { state: 'attached' });
  await pagina.click('#cmd-collage');
  await pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.composto, null, { timeout: 60000 });
  while (!(await pagina.$eval('#cmd-piu-foto', (b) => b.disabled))) await pagina.click('#cmd-piu-foto');
  await pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.composto && document.querySelectorAll('.casella-collage').length === 8, null, { timeout: 60000 });
}

// Quello che si vede sul foglio: caselle, volti e parti importanti, in pixel dello schermo
const foglio = (pagina) => pagina.evaluate(() => {
  const nomi = [...document.querySelectorAll('.telaietto')].map((b) => b.getAttribute('aria-label').replace(/^Tieni fuori /, ''));
  const r = (e) => { const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, w: q.width, h: q.height }; };
  return {
    foglio: r(document.getElementById('foglio-collage')),
    caselle: [...document.querySelectorAll('.casella-collage')].map((li) => ({
      nome: nomi[Number(li.dataset.i)], r: r(li),
      volti: [...li.querySelectorAll('.segno-volto')].map(r),
      parti: [...li.querySelectorAll('.segno-parte')].map(r),
    })),
    fasi: [...document.querySelectorAll('#diario li')].map((li) => li.className).join(','),
    etichetta: document.getElementById('foglio-collage').getAttribute('aria-label'),
  };
});
const dentro = (a, b, tolleranza = 1) => a.x >= b.x - tolleranza && a.y >= b.y - tolleranza && a.x + a.w <= b.x + b.w + tolleranza && a.y + a.h <= b.y + b.h + tolleranza;
const comune = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

function controllaFoglio(f, come) {
  const per = Object.fromEntries(f.caselle.map((c) => [c.nome, c]));
  const volti = Object.fromEntries(f.caselle.map((c) => [c.nome, c.volti.length]));
  controlla(volti['ritratto.jpg'] === 1 && volti['gruppo.jpg'] === 3 && volti['bordo.jpg'] === 1, `${come}: i volti si trovano tutti`, JSON.stringify(volti));
  const senza = ['mare.jpg', 'citta.jpg', 'fiori.jpg', 'faro.jpg', 'strisce.jpg'];
  controlla(senza.every((n) => volti[n] === 0), `${come}: nelle foto senza persone non si vedono volti`);
  const tagliati = f.caselle.flatMap((c) => c.volti.filter((v) => !dentro(v, c.r)).map(() => c.nome));
  controlla(!tagliati.length, `${come}: nessun volto è tagliato`, tagliati.join(', '));
  const parti = senza.map((n) => per[n]).filter((c) => c.parti.length === 1);
  controlla(parti.length === senza.length, `${come}: ogni foto senza volti ha la sua parte importante`);
  const quote = parti.map((c) => [c.nome, comune(c.parti[0], c.r) / (c.parti[0].w * c.parti[0].h)]);
  const dettaglio = quote.map(([n, q]) => `${n} ${(q * 100).toFixed(0)}%`).join(', ');
  // una parte importante piccola resta intera; una grande (un prato fiorito, una città larga) può perdere un orlo
  controlla(quote.find(([n]) => n === 'faro.jpg')[1] > 0.99, `${come}: una parte importante piccola resta intera`, dettaglio);
  controlla(quote.every(([, q]) => q >= 0.75), `${come}: delle parti importanti grandi si vedono almeno tre quarti`, dettaglio);
  // il foglio coperto: le caselle stanno dentro, non si sovrappongono, e sommate fanno tutto il foglio
  const area = f.caselle.reduce((a, c) => a + c.r.w * c.r.h, 0);
  let sovrapposte = 0;
  for (let a = 0; a < f.caselle.length; a++) for (let b = a + 1; b < f.caselle.length; b++) sovrapposte += comune(f.caselle[a].r, f.caselle[b].r);
  controlla(f.caselle.every((c) => dentro(c.r, f.foglio)) && sovrapposte < 1 && Math.abs(area / (f.foglio.w * f.foglio.h) - 1) < 0.01, `${come}: le foto coprono tutto il foglio`, `${(area / (f.foglio.w * f.foglio.h) * 100).toFixed(1)}%`);
}

// ---------- 1. Il collage, con il modello dei volti ----------
let { contesto, pagina } = await nuovaPagina();
await scriviFoto(pagina);
const originali = await impronte(pagina);
// la seconda apertura è quella guidata dal service worker
await pagina.reload();
await pagina.waitForFunction(() => navigator.serviceWorker.controller);

// mentre compone, la pagina deve restare viva: si misura il tempo fra un fotogramma e l'altro
await pagina.evaluate(() => {
  window.__salti = [];
  let prima = performance.now();
  const giro = (t) => { window.__salti.push(t - prima); prima = t; if (!window.__basta) requestAnimationFrame(giro); };
  requestAnimationFrame(giro);
});
await componiTutte(pagina);
const salto = await pagina.evaluate(() => { window.__basta = true; return Math.max(...window.__salti.slice(1)); });
controlla(salto < 250, 'mentre compone la pagina non si blocca', `il fotogramma più lento ${Math.round(salto)} ms`);

let f = await foglio(pagina);
controllaFoglio(f, 'schermo');
await pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.affinato, null, { timeout: 60000 });
controlla((await foglio(pagina)).fasi === 'fatto,fatto,fatto,fatto,fatto', 'alla fine il diario segna fatte tutte le fasi');
controlla(f.etichetta === 'Il collage: 8 foto, 5 volti.', 'chi usa un lettore di schermo sente quante foto e quanti volti', f.etichetta);
controlla(richiesteModello.length >= 2 && richiesteModello.every((p) => p.startsWith('/modelli/yunet-2023mar.')), 'il modello dei volti arriva da Menabò stesso', [...new Set(richiesteModello)].join(' '));
const cassetto = await pagina.evaluate(async () => (await (await caches.open('modelli-menabo')).keys()).map((r) => new URL(r.url).pathname).sort());
controlla(cassetto.join(' ') === '/modelli/yunet-2023mar.bin /modelli/yunet-2023mar.json', 'e resta nel browser', cassetto.join(' '));

// Un'altra misura: si ricompone, con gli stessi volti
await pagina.selectOption('#misura-collage', '2480x3508');
await pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.composto, null, { timeout: 60000 });
f = await foglio(pagina);
controllaFoglio(f, 'A4 verticale');
await pagina.selectOption('#misura-collage', '2000x2000');
await pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.composto, null, { timeout: 60000 });
controllaFoglio(await foglio(pagina), 'quadrata');

// La scheda «Informazioni» dice il nome e la licenza del modello
const info = await pagina.evaluate(async () => {
  const a = [...document.querySelectorAll('#scheda-info a')].find((x) => x.getAttribute('href') === 'modelli/licenze/yunet.txt');
  return { testo: document.getElementById('scheda-info').textContent.includes('YuNet'), licenza: a ? (await (await fetch(a.href)).text()).startsWith('MIT License') : false };
});
controlla(info.testo && info.licenza, 'la scheda «Informazioni» nomina YuNet e porta alla sua licenza');

// ---------- 2. Senza internet ----------
await contesto.setOffline(true);
await pagina.reload();
await pagina.waitForFunction(() => navigator.serviceWorker.controller);
await componiTutte(pagina);
controllaFoglio(await foglio(pagina), 'senza internet');
await contesto.setOffline(false);
await contesto.close();

// ---------- 3. Con il movimento ridotto le foto compaiono già al loro posto ----------
({ contesto, pagina } = await nuovaPagina({ calmo: true }));
await scriviFoto(pagina);
await pagina.click('#cmd-apri-grande');
await pagina.waitForSelector('.miniatura[data-indice="7"]', { state: 'attached' });
await pagina.click('#cmd-collage');
await pagina.waitForFunction(() => document.querySelector('#diario li:nth-child(3)').className === 'ora' || document.getElementById('foglio-collage').dataset.composto, null, { timeout: 60000 });
const inVolo = await pagina.evaluate(() => document.querySelectorAll('.casella-collage.in-volo').length + [...document.querySelectorAll('.casella-collage')].filter((li) => li.style.transform).length);
controlla(inVolo === 0, 'con il movimento ridotto nessuna foto vola');
await pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.composto, null, { timeout: 60000 });
await contesto.close();

// ---------- 4. Se il modello non si scarica, il collage si fa lo stesso ----------
const erroriPrima = errori.length;
({ contesto, pagina } = await nuovaPagina({ senzaModello: true }));
await scriviFoto(pagina);
await componiTutte(pagina);
f = await foglio(pagina);
const nota = await pagina.textContent('#nota-collage');
controlla(/Non riesco a scaricare il modello/.test(nota), 'la nota dice che il modello non è arrivato', nota);
controlla(f.caselle.length === 8 && f.caselle.every((c) => c.volti.length === 0 && c.parti.length === 1), 'e ogni foto ha comunque la sua parte importante');
const finale = await impronte(pagina);
// qui il 404 del modello mancante è voluto
errori.splice(erroriPrima, errori.length - erroriPrima, ...errori.slice(erroriPrima).filter((e) => !/status of 404/.test(e)));
await contesto.close();

controlla(JSON.stringify(finale) === JSON.stringify(originali), 'nessun file originale è cambiato, e nessun file nuovo');
controlla(!errori.length, 'nessun errore nella console', [...new Set(errori)].join(' | '));
controlla(!usciti.length, 'nessuna richiesta fuori dal computer', usciti.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli falliti.` : '\nTutto a posto.');
process.exit(falliti ? 1 : 0);
