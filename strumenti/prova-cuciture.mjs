// Prova della tappa 18c: le cuciture e la sfumatura del collage.
//   node strumenti/prova-cuciture.mjs
// Usa le otto foto disegnate di strumenti/visi.mjs. Controlla che le cuciture si vedano mentre si fanno,
// che passino fuori dai volti e dalle parti importanti, e dove le foto si somigliano;
// che i volti restino come sono; che dove due foto si incontrano non resti un gradino;
// che la pagina non si blocchi e che cambiare misura o uscire a metà non rompa niente.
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

async function nuovaPagina({ calmo = false } = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: calmo ? 'reduce' : 'no-preference' });
  await contesto.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== '127.0.0.1') { usciti.push(u.href); return route.abort(); }
    return route.continue();
  });
  await contesto.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Visi', { create: true });
  });
  const pagina = await contesto.newPage();
  pagina.on('pageerror', (e) => errori.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await pagina.goto(url);
  await scriviVisi(pagina);
  return { contesto, pagina };
}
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
const pronto = (pagina) => pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.affinato, null, { timeout: 90000 });
async function apriTutte(pagina) {
  await pagina.click('#cmd-apri-grande');
  await pagina.waitForSelector('.miniatura[data-indice="7"]', { state: 'attached' });
  await pagina.click('#cmd-collage');
  await pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.composto, null, { timeout: 60000 });
  while (!(await pagina.$eval('#cmd-piu-foto', (b) => b.disabled))) await pagina.click('#cmd-piu-foto');
  await pagina.waitForFunction(() => document.querySelectorAll('.casella-collage').length === 8, null, { timeout: 60000 });
}

// ---------- 1. Le cuciture, mentre si fanno ----------
let { contesto, pagina } = await nuovaPagina();
const originali = await impronte(pagina);
await pagina.evaluate(() => {
  window.__salti = [];
  let prima = performance.now();
  const giro = (t) => { window.__salti.push(t - prima); prima = t; if (!window.__basta) requestAnimationFrame(giro); };
  requestAnimationFrame(giro);
});
await apriTutte(pagina);
await pagina.waitForFunction(() => document.getElementById('cuciture-collage').classList.contains('vista'), null, { timeout: 60000 });
const mentre = await pagina.evaluate(() => {
  const f = document.getElementById('foglio-collage').getBoundingClientRect();
  const r = (e) => { const q = e.getBoundingClientRect(); return { x: q.left - f.left, y: q.top - f.top, w: q.width, h: q.height }; };
  const nomi = [...document.querySelectorAll('.telaietto')].map((b) => b.getAttribute('aria-label').replace(/^Tieni fuori /, ''));
  return {
    linee: [...document.querySelectorAll('#cuciture-collage polyline')].map((l) => l.getAttribute('points').split(' ').map((p) => p.split(',').map(Number)).map(([x, y]) => [x * f.width, y * f.height])),
    fase: document.querySelector('#diario li:nth-child(4)').className,
    volti: [...document.querySelectorAll('.segno-volto')].map(r),
    faro: [...document.querySelectorAll('.casella-collage')].filter((li) => nomi[Number(li.dataset.i)] === 'faro.jpg').map((li) => r(li.querySelector('.segno-parte')))[0],
  };
});
controlla(mentre.fase === 'ora' && mentre.linee.length === 7, 'mentre cuce, le sette cuciture si vedono a matita sul foglio', `${mentre.linee.length} cuciture, fase ${mentre.fase}`);
await pagina.waitForTimeout(500);
controlla(await pagina.evaluate(() => document.getElementById('cuciture-collage').classList.contains('vista')), 'e restano in vista abbastanza per vederle');
const nelRiquadro = (p, q) => p[0] > q.x + 1 && p[0] < q.x + q.w - 1 && p[1] > q.y + 1 && p[1] < q.y + q.h - 1;
const sulVolto = mentre.linee.flat().filter((p) => mentre.volti.some((q) => nelRiquadro(p, q))).length;
controlla(mentre.volti.length === 5 && sulVolto === 0, 'nessuna cucitura passa su un volto', `${sulVolto} punti su ${mentre.linee.flat().length}`);
const sulFaro = mentre.linee.flat().filter((p) => nelRiquadro(p, mentre.faro)).length;
controlla(sulFaro === 0, 'né sulla parte importante piccola', `${sulFaro} punti`);

// ---------- 2. Il collage sfumato ----------
await pronto(pagina);
const salto = await pagina.evaluate(() => { window.__basta = true; return Math.max(...window.__salti.slice(1)); });
controlla(salto < 250, 'mentre cuce e sfuma la pagina non si blocca', `il fotogramma più lento ${Math.round(salto)} ms`);
const fine = await pagina.evaluate(() => ({
  fasi: [...document.querySelectorAll('#diario li')].map((li) => li.className).join(','),
  stato: document.getElementById('stato-diario').textContent,
  tela: document.getElementById('tela-collage').classList.contains('vista'),
  cuciture: document.getElementById('foglio-collage').dataset.cuciture.split(' ').map(Number),
}));
controlla(fine.fasi === 'fatto,fatto,fatto,fatto,fatto' && fine.stato === 'Il collage è pronto.' && fine.tela, 'alla fine il diario è tutto fatto e il collage sfumato è in vista', fine.stato);
controlla(fine.cuciture[0] < 0.9 * fine.cuciture[1] && fine.cuciture[0] < fine.cuciture[2], 'le cuciture passano dove le due foto si somigliano di più', `differenza lungo le cuciture ${fine.cuciture[0]}, sul taglio dritto ${fine.cuciture[1]}, in media nelle fasce ${fine.cuciture[2]}`);

// I volti restano come sono: si confrontano con la stessa foto disegnata a parte, senza sfumature
// Dove due foto si incontrano: il gradino nel collage sfumato, rispetto alle foto solo accostate
const pixel = await pagina.evaluate(() => {
  const f = document.getElementById('foglio-collage').getBoundingClientRect();
  const tela = document.getElementById('tela-collage');
  const W = tela.width, H = tela.height, k = W / f.width;
  const sfumato = tela.getContext('2d').getImageData(0, 0, W, H).data;
  const accostate = document.createElement('canvas'); accostate.width = W; accostate.height = H;
  const g = accostate.getContext('2d');
  const caselle = [...document.querySelectorAll('.casella-collage')].map((li) => {
    const c = li.getBoundingClientRect(), img = li.querySelector('img').getBoundingClientRect();
    const r = { x: (c.left - f.left) * k, y: (c.top - f.top) * k, w: c.width * k, h: c.height * k };
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    g.drawImage(li.querySelector('img'), (img.left - f.left) * k, (img.top - f.top) * k, img.width * k, img.height * k);
    g.restore();
    return r;
  });
  const netto = g.getImageData(0, 0, W, H).data;
  const diff = (a, b, i, j) => Math.abs(a[i] - b[j]) + Math.abs(a[i + 1] - b[j + 1]) + Math.abs(a[i + 2] - b[j + 2]);
  // i volti, un poco stretti per non contare il bordo
  let dv = 0, nv = 0;
  for (const s of document.querySelectorAll('.segno-volto')) {
    const q = s.getBoundingClientRect();
    const x0 = Math.ceil((q.left - f.left + q.width * 0.1) * k), x1 = Math.floor((q.right - f.left - q.width * 0.1) * k);
    const y0 = Math.ceil((q.top - f.top + q.height * 0.1) * k), y1 = Math.floor((q.bottom - f.top - q.height * 0.1) * k);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; dv += diff(sfumato, netto, i, i) / 3; nv++; }
  }
  // i bordi fra le caselle: il salto da un pixel al vicino, attraverso il bordo
  let gs = 0, gn = 0, ns = 0;
  for (const c of caselle) {
    const xd = Math.round(c.x + c.w);
    if (xd < W - 2) for (let y = Math.ceil(c.y) + 2; y < c.y + c.h - 2; y++) { const i = (y * W + xd) * 4; gs += diff(sfumato, sfumato, i, i - 4); gn += diff(netto, netto, i, i - 4); ns++; }
    const yd = Math.round(c.y + c.h);
    if (yd < H - 2) for (let x = Math.ceil(c.x) + 2; x < c.x + c.w - 2; x++) { const i = (yd * W + x) * 4; gs += diff(sfumato, sfumato, i, i - 4 * W); gn += diff(netto, netto, i, i - 4 * W); ns++; }
  }
  return { volti: dv / nv, gradinoSfumato: gs / ns, gradinoNetto: gn / ns, W };
});
controlla(pixel.volti < 6, 'i volti restano come sono, senza sfumature sopra', `differenza media ${pixel.volti.toFixed(1)} su 255`);
controlla(pixel.gradinoSfumato < 0.4 * pixel.gradinoNetto, 'dove due foto si incontrano non resta un gradino', `salto medio ${pixel.gradinoSfumato.toFixed(1)}, accostate ${pixel.gradinoNetto.toFixed(1)}`);
controlla(pixel.W === Math.round(await pagina.$eval('#foglio-collage', (f) => f.getBoundingClientRect().width)), 'il collage rifinito ha la misura del foglio sullo schermo', `${pixel.W} pixel`);

// ---------- 3. Cambiare misura a metà, e uscire a metà ----------
await pagina.selectOption('#misura-collage', '2480x3508');
await pagina.waitForFunction(() => document.getElementById('cuciture-collage').classList.contains('vista'), null, { timeout: 60000 });
await pagina.selectOption('#misura-collage', '2000x2000');
await pronto(pagina);
const quadrato = await pagina.$eval('#tela-collage', (t) => t.width / t.height);
controlla(Math.abs(quadrato - 1) < 0.01, 'cambiando misura a metà, il collage finale ha l\'ultima misura', quadrato.toFixed(3));
await pagina.selectOption('#misura-collage', '1920x1080');
await pagina.waitForFunction(() => document.getElementById('cuciture-collage').classList.contains('vista'), null, { timeout: 60000 });
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('luminoso').hidden);
await pagina.waitForTimeout(1500);
controlla(!errori.length, 'uscendo a metà non succede niente di strano', errori.join(' | '));
await pagina.click('#cmd-collage');
await pronto(pagina);
controlla(await pagina.$eval('#tela-collage', (t) => t.classList.contains('vista')), 'e rientrando il collage si rifà da capo');
const dopo = await impronte(pagina);
await contesto.close();

// ---------- 4. Con il movimento ridotto si arriva alla fine lo stesso ----------
({ contesto, pagina } = await nuovaPagina({ calmo: true }));
await apriTutte(pagina);
await pronto(pagina);
controlla(await pagina.$eval('#tela-collage', (t) => t.classList.contains('vista')), 'con il movimento ridotto il collage sfumato arriva');
await contesto.close();

controlla(JSON.stringify(dopo) === JSON.stringify(originali), 'nessun file originale è cambiato, e nessun file nuovo');
controlla(!errori.length, 'nessun errore nella console', [...new Set(errori)].join(' | '));
controlla(!usciti.length, 'nessuna richiesta fuori dal computer', usciti.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli falliti.` : '\nTutto a posto.');
process.exit(falliti ? 1 : 0);
