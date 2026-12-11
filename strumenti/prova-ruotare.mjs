// Prova della tappa 6: ruotare e specchiare, con il prima e il dopo, annullare e ripetere.
//   node strumenti/prova-ruotare.mjs [cartella-per-le-foto]
// L'immagine di prova ha quattro quadrati di colore diverso: dai colori agli angoli
// si capisce come è stata girata. La prova tiene un suo modello degli angoli,
// indipendente dal codice dell'app, e lo confronta con il "dopo" a ogni passo.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { servi } from './servi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const cartellaFoto = process.argv[2];
if (cartellaFoto) mkdirSync(cartellaFoto, { recursive: true });

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${!condizione && dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const COLORI = { R: [220, 40, 40], G: [40, 170, 60], B: [40, 70, 200], Y: [230, 200, 40] };
const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1 });
const usciti = [];
await contesto.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === '127.0.0.1') return route.continue();
  usciti.push(u.href);
  return route.abort();
});
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Quadri');
});
await pagina.goto(url);

// La cartella: "a quadri.png" (400 × 300) e "b rovinata.jpg"
const impronta = () => pagina.evaluate(async () => {
  const f = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Quadri')).getFileHandle('a quadri.png');
  const dati = new Uint8Array(await (await f.getFile()).arrayBuffer());
  const h = await crypto.subtle.digest('SHA-256', dati);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
});
await pagina.evaluate(async (colori) => {
  const cartella = await (await navigator.storage.getDirectory()).getDirectoryHandle('Quadri', { create: true });
  const tela = document.createElement('canvas');
  tela.width = 400; tela.height = 300;
  const g = tela.getContext('2d');
  const riempi = (c, x, y) => { g.fillStyle = `rgb(${c.join(',')})`; g.fillRect(x, y, 200, 150); };
  riempi(colori.R, 0, 0); riempi(colori.G, 200, 0); riempi(colori.B, 0, 150); riempi(colori.Y, 200, 150);
  const blob = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
  const scrivi = async (nome, dati) => {
    const w = await (await cartella.getFileHandle(nome, { create: true })).createWritable();
    await w.write(dati); await w.close();
  };
  await scrivi('a quadri.png', blob);
  await scrivi('b rovinata.jpg', new Uint8Array([0xff, 0xd8, 1, 2]));
}, COLORI);
const improntaIniziale = await impronta();

await pagina.click('#cmd-apri-grande');
await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
await pagina.keyboard.press('Enter'); // dal provino alla camera oscura
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'a quadri.png' && document.getElementById('foto').complete);

// Gli angoli del "dopo": in alto a sinistra, in alto a destra, in basso a destra, in basso a sinistra
const angoli = () => pagina.evaluate(() => {
  const t = document.getElementById('dopo');
  const g = t.getContext('2d');
  const punto = (fx, fy) => [...g.getImageData(Math.floor(t.width * fx), Math.floor(t.height * fy), 1, 1).data].slice(0, 3);
  return { lati: [t.width, t.height], colori: [punto(0.1, 0.1), punto(0.9, 0.1), punto(0.9, 0.9), punto(0.1, 0.9)] };
});
const nomeColore = (c) => Object.entries(COLORI).find(([, v]) => v.every((x, i) => Math.abs(x - c[i]) < 12))?.[0] || '?';
const descrivi = async () => {
  const a = await angoli();
  return { verticale: a.lati[1] > a.lati[0], angoli: a.colori.map(nomeColore).join('') };
};

// 1. L'attrezzo per sistemare
await pagina.mouse.move(640, 300);
await pagina.hover('#cmd-sistema');
controlla(await pagina.locator('#etichetta').textContent() === 'Sistema questa foto', 'c\'è l\'attrezzo "Sistema questa foto"');
await pagina.click('#cmd-sistema');
controlla(await pagina.locator('#banco-lavoro').isVisible(), 'si apre il banco di lavoro');
const pannelli = await pagina.evaluate(() => [...document.querySelectorAll('.pannello figcaption')].map((f) => f.textContent));
controlla(pannelli.join(',') === 'Prima,Dopo', 'il prima e il dopo stanno affiancati', pannelli.join(','));
const primaVista = await pagina.evaluate(() => { const p = document.getElementById('prima'); return { w: p.naturalWidth, h: p.naturalHeight, x: p.getBoundingClientRect().left, xd: document.getElementById('dopo').getBoundingClientRect().left }; });
controlla(primaVista.w === 400 && primaVista.x < primaVista.xd, 'a sinistra l\'originale, a destra il risultato');
let d = await descrivi();
controlla(d.angoli === 'RGYB' && !d.verticale, 'all\'inizio il dopo è uguale al prima', JSON.stringify(d));
controlla(await pagina.locator('#cmd-annulla').isDisabled(), 'all\'inizio non c\'è niente da annullare');
controlla(await pagina.locator('#cmd-lente').isHidden() && await pagina.locator('#cmd-sistema').isHidden() && await pagina.locator('#cmd-apri').isHidden(),
  'mentre sistemi, nell\'angolo restano solo i comandi che servono');
for (const [id, nome] of [['cmd-ruota-sinistra', 'Ruota a sinistra'], ['cmd-ruota-destra', 'Ruota a destra'], ['cmd-specchia', 'Specchia'], ['cmd-annulla', 'Annulla'], ['cmd-ripeti', 'Ripeti'], ['cmd-guarda', 'Torna a guardare']]) {
  await pagina.hover('#' + id);
  const testo = await pagina.locator('#etichetta').textContent();
  controlla(testo.startsWith(nome), `l'attrezzo si chiama "${nome}"`, testo);
}

// 2. Ogni attrezzo da solo
await pagina.click('#cmd-ruota-destra');
d = await descrivi();
controlla(d.angoli === 'BRGY' && d.verticale, 'ruota a destra: un quarto di giro in senso orario', JSON.stringify(d));
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-ruota-a-destra.png') });
await pagina.click('#cmd-annulla');
await pagina.click('#cmd-ruota-sinistra');
d = await descrivi();
controlla(d.angoli === 'GYBR' && d.verticale, 'ruota a sinistra: un quarto di giro in senso antiorario', JSON.stringify(d));
await pagina.click('#cmd-annulla');
await pagina.click('#cmd-specchia');
d = await descrivi();
controlla(d.angoli === 'GRBY' && !d.verticale, 'specchia: la destra va a sinistra', JSON.stringify(d));
await pagina.click('#cmd-annulla');

// 3. Tante combinazioni, contro un modello indipendente degli angoli
const modello = { storia: [['R', 'G', 'Y', 'B']], punto: 0 };
const giraModello = (a, op) => {
  if (op === 'destra') return [a[3], a[0], a[1], a[2]];
  if (op === 'sinistra') return [a[1], a[2], a[3], a[0]];
  return [a[1], a[0], a[3], a[2]]; // specchia
};
let semi = 7;
const caso = () => { semi = (semi * 1103515245 + 12345) % 2147483648; return semi / 2147483648; };
const operazioni = ['destra', 'sinistra', 'specchia', 'annulla', 'ripeti'];
const pulsanti = { destra: '#cmd-ruota-destra', sinistra: '#cmd-ruota-sinistra', specchia: '#cmd-specchia', annulla: '#cmd-annulla', ripeti: '#cmd-ripeti' };
let sbagliate = 0;
for (let i = 0; i < 40; i++) {
  const op = operazioni[Math.floor(caso() * operazioni.length)];
  if (op === 'annulla') { if (modello.punto > 0) modello.punto--; }
  else if (op === 'ripeti') { if (modello.punto < modello.storia.length - 1) modello.punto++; }
  else {
    modello.storia = modello.storia.slice(0, modello.punto + 1);
    modello.storia.push(giraModello(modello.storia[modello.punto], op));
    modello.punto++;
  }
  if (!(await pagina.locator(pulsanti[op]).isDisabled())) await pagina.click(pulsanti[op]);
  const atteso = modello.storia[modello.punto].join('');
  d = await descrivi();
  const verticaleAtteso = atteso !== 'RGYB' && atteso !== 'GRBY' && atteso !== 'YBRG' && atteso !== 'BYGR';
  if (d.angoli !== atteso || d.verticale !== verticaleAtteso) { sbagliate++; console.log(`     passo ${i} (${op}): atteso ${atteso}, visto ${d.angoli}`); }
}
controlla(sbagliate === 0, 'quaranta passi a caso tra ruotare, specchiare, annullare e ripetere: il dopo è sempre giusto', `${sbagliate} sbagliati`);

// 4. Annullare tutto riporta esattamente all'inizio
while (!(await pagina.locator('#cmd-annulla').isDisabled())) await pagina.click('#cmd-annulla');
d = await descrivi();
controlla(d.angoli === 'RGYB' && !d.verticale, 'annullando tutto si torna esattamente all\'inizio', JSON.stringify(d));

// 5. Le scorciatoie da tastiera
await pagina.click('#cmd-ruota-destra');
await pagina.keyboard.press('Control+z');
controlla((await descrivi()).angoli === 'RGYB', 'Ctrl+Z annulla');
await pagina.keyboard.press('Control+Shift+z');
controlla((await descrivi()).angoli === 'BRGY', 'Ctrl+Maiuscolo+Z ripete');
await pagina.keyboard.press('Control+z');
await pagina.keyboard.press('Control+y');
controlla((await descrivi()).angoli === 'BRGY', 'Ctrl+Y ripete');

// 6. Le frecce non cambiano foto mentre si sistema
await pagina.keyboard.press('ArrowRight');
await pagina.waitForTimeout(200);
controlla(await pagina.locator('#banco-lavoro').isVisible() && (await pagina.title()) === 'a quadri.png · Menabò', 'mentre sistemi, le frecce non portano via la foto');

// 7. Tornare a guardare con modifiche: prima si chiede
await pagina.keyboard.press('Escape');
const conferma = pagina.locator('#conferma-lascia');
controlla(await conferma.isVisible(), 'con modifiche non salvate, tornare a guardare chiede conferma');
const testoConferma = (await conferma.textContent()).replace(/\s+/g, ' ');
controlla(testoConferma.includes('non sono salvate') && testoConferma.includes('La foto originale resta com\'era'), 'la conferma dice cosa si perde e che l\'originale resta com\'era');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-conferma.png') });
controlla(await pagina.evaluate(() => document.activeElement?.value === 'resta'), 'la scelta già pronta è "Continua a sistemare"');
await pagina.keyboard.press('Enter');
controlla(await conferma.isHidden() && await pagina.locator('#banco-lavoro').isVisible() && (await descrivi()).angoli === 'BRGY', '"Continua a sistemare" lascia tutto com\'era');
await pagina.keyboard.press('Escape');
await pagina.keyboard.press('Escape');
controlla(await conferma.isHidden() && await pagina.locator('#banco-lavoro').isVisible(), 'anche Esc sulla conferma lascia tutto com\'era');
await pagina.click('#cmd-guarda');
await pagina.click('#conferma-lascia button[value="lascia"]');
await pagina.locator('#banco-lavoro').waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
controlla(await pagina.locator('#banco-lavoro').isHidden() && await pagina.locator('#visore').isVisible(), '"Torna a guardare senza salvare" riporta alla foto');
controlla((await pagina.title()) === 'a quadri.png · Menabò', 'è la stessa foto');

// 8. Senza modifiche (o con quattro quarti di giro) si torna a guardare senza domande
await pagina.click('#cmd-sistema');
for (let i = 0; i < 4; i++) await pagina.click('#cmd-ruota-destra');
await pagina.click('#cmd-guarda');
controlla(await conferma.isHidden() && await pagina.locator('#banco-lavoro').isHidden(), 'dopo un giro intero la foto è com\'era: nessuna domanda');

// 9. L'originale non è cambiato
controlla(await impronta() === improntaIniziale, 'il file originale è identico, byte per byte');

// 10. Su una foto che non si apre l'attrezzo non c'è
await pagina.keyboard.press('ArrowRight');
await pagina.waitForFunction(() => !document.getElementById('cartolina').hidden);
await pagina.mouse.move(600, 300);
controlla(await pagina.locator('#cmd-sistema').isHidden(), 'su un file che non si apre non c\'è niente da sistemare');
await pagina.keyboard.press('ArrowLeft');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'a quadri.png');
controlla(await pagina.locator('#cmd-sistema').isVisible(), 'tornando alla foto, l\'attrezzo ricompare');

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
