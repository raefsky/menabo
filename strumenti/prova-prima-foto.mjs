// Prova della tappa 2: aprire una cartella e vedere subito la prima foto.
//   node strumenti/prova-prima-foto.mjs [cartella-per-le-foto]
// La finestra "Scegli cartella" del sistema non si può pilotare: la prova la sostituisce
// con una cartella vera nello spazio privato del browser (OPFS), riempita di immagini generate.
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { servi } from './servi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const qui = dirname(fileURLToPath(import.meta.url));
const cartellaFoto = process.argv[2];
if (cartellaFoto) mkdirSync(cartellaFoto, { recursive: true });

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${!condizione && dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const ORDINE_ATTESO = [
  'Àncora animata.gif', 'foto 1.jpg', 'foto 2.png', 'foto 3 è città.bmp', 'foto 10.webp',
  'orientata.jpg', 'ritratto.HEIC', 'rovinata.jpg',
];

// Prima di caricare l'app: la finestra di scelta finta e il conteggio degli indirizzi delle immagini
const preparazione = () => {
  window.__scelta = { esito: 'cartella', nome: 'Prova' };
  window.showDirectoryPicker = async () => {
    const s = window.__scelta;
    if (s.esito === 'annulla') throw new DOMException('Annullato', 'AbortError');
    const radice = await navigator.storage.getDirectory();
    return radice.getDirectoryHandle(s.nome);
  };
  window.__indirizziVivi = 0;
  const crea = URL.createObjectURL.bind(URL);
  const revoca = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (o) => { window.__indirizziVivi++; return crea(o); };
  URL.revokeObjectURL = (u) => { window.__indirizziVivi--; return revoca(u); };
};

const { server, url } = await servi();
const browser = await chromium.launch();
const usciti = [];
const errori = [];

async function nuovaPagina(opzioni = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1, ...opzioni });
  await contesto.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1') return route.continue();
    usciti.push(u.href);
    return route.abort();
  });
  const pagina = await contesto.newPage();
  pagina.on('pageerror', (e) => errori.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  return { contesto, pagina };
}

const { contesto, pagina } = await nuovaPagina();
await pagina.addInitScript(preparazione);
await pagina.goto(url);
await pagina.addScriptTag({ path: join(qui, 'prova/genera.js') });
const immagini = await pagina.evaluate(() => window.generaImmaginiProva());

// Le cartelle di prova nello spazio privato del browser
await pagina.evaluate(async (elenco) => {
  const radice = await navigator.storage.getDirectory();
  const scrivi = async (cartella, nome, bytes) => {
    const f = await cartella.getFileHandle(nome, { create: true });
    const w = await f.createWritable();
    await w.write(new Uint8Array(bytes));
    await w.close();
  };
  const prova = await radice.getDirectoryHandle('Prova', { create: true });
  for (const { nome, bytes } of elenco) await scrivi(prova, nome, bytes);
  const sotto = await prova.getDirectoryHandle('sottocartella', { create: true });
  await scrivi(sotto, 'dentro.png', elenco[1].bytes);
  const vuota = await radice.getDirectoryHandle('Senza immagini', { create: true });
  await scrivi(vuota, 'note.txt', elenco.find((i) => i.nome === 'note.txt').bytes);
}, immagini);

// Quale foto si vede: nome, misure, colore al centro
const visto = () => pagina.evaluate(() => {
  const foto = document.getElementById('foto');
  const cartolina = document.getElementById('cartolina');
  if (!cartolina.hidden) return { cartolina: cartolina.textContent.trim().replace(/\s+/g, ' '), titolo: document.title };
  if (foto.hidden || !foto.complete || !foto.naturalWidth) return { niente: true };
  const c = document.createElement('canvas');
  c.width = foto.naturalWidth; c.height = foto.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(foto, 0, 0);
  const [r, gg, b] = g.getImageData(c.width / 2, c.height / 2, 1, 1).data;
  const box = foto.getBoundingClientRect();
  return { nome: foto.dataset.nome, misure: `${foto.naturalWidth}x${foto.naturalHeight}`, colore: [r, gg, b], titolo: document.title, box: { w: box.width, h: box.height } };
});
const attendiNome = (nome) => pagina.waitForFunction((n) => {
  const foto = document.getElementById('foto');
  const cartolina = document.getElementById('cartolina');
  return (!foto.hidden && foto.dataset.nome === n && foto.complete && foto.naturalWidth > 0)
    || (!cartolina.hidden && cartolina.textContent.includes(n));
}, nome, { timeout: 5000 });
const vicino = (a, b) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= 14);

// 1. Il banco invita ad aprire una cartella
controlla(await pagina.locator('#invito').textContent() === 'Il banco è pronto.Apri una cartella per cominciare.', 'il banco invita ad aprire una cartella');
controlla(await pagina.locator('#cmd-apri-grande').isVisible(), 'sul banco c\'è il cassetto grande');
await pagina.hover('#cmd-apri-grande');
controlla(await pagina.locator('#etichetta').textContent() === 'Apri una cartella', 'il cassetto si chiama "Apri una cartella"');

// 2. Annullare la scelta non cambia niente
await pagina.evaluate(() => { window.__scelta = { esito: 'annulla' }; });
await pagina.click('#cmd-apri-grande');
await pagina.waitForTimeout(200);
controlla(await pagina.locator('#visore').isHidden() && await pagina.locator('.banco').isVisible(), 'chiudere la finestra senza scegliere lascia il banco com\'era');

// 3. Una cartella senza immagini
await pagina.evaluate(() => { window.__scelta = { esito: 'cartella', nome: 'Senza immagini' }; });
await pagina.click('#cmd-apri-grande');
await pagina.waitForFunction(() => document.getElementById('invito').textContent.includes('non ci sono immagini'));
controlla((await pagina.locator('#invito').textContent()).startsWith('Nella cartella Senza immagini non ci sono immagini.'), 'una cartella senza immagini lo dice con una frase semplice');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-senza-immagini.png') });

// 4. La cartella di prova: subito la prima foto, grande
await pagina.evaluate(() => { window.__scelta = { esito: 'cartella', nome: 'Prova' }; });
await pagina.click('#cmd-apri-grande');
await attendiNome(ORDINE_ATTESO[0]);
let v = await visto();
controlla(v.nome === 'Àncora animata.gif', 'la prima foto compare subito, in ordine di nome', v.nome);
controlla(v.titolo === 'Àncora animata.gif · Menabò', 'il titolo della finestra dice il nome della foto', v.titolo);
controlla(await pagina.locator('.banco').isHidden(), 'il banco lascia il posto alla foto');
const fondo = await pagina.evaluate(() => ({
  colore: getComputedStyle(document.getElementById('visore')).backgroundColor,
  lampada: getComputedStyle(document.querySelector('.lampada')).opacity,
}));
const [fr, fg, fb] = fondo.colore.match(/\d+/g).map(Number);
controlla(fr === fg && fg === fb, 'intorno alla foto il fondo è neutro, senza rosso', fondo.colore);
await pagina.waitForTimeout(500);
controlla((await pagina.evaluate(() => getComputedStyle(document.querySelector('.lampada')).opacity)) === '0', 'mentre guardi la luce rossa si spegne');
controlla(v.box.w > 600, 'la foto piccola si vede grande nella finestra', `${Math.round(v.box.w)}x${Math.round(v.box.h)}`);

// La GIF si muove: tra alcune fotografie dello schermo, a poca distanza, almeno due sono diverse.
// Più scatti brevi, perché due soli potrebbero cadere sullo stesso fotogramma.
const scattiGif = [];
for (let i = 0; i < 6; i++) {
  scattiGif.push(await pagina.locator('#foto').screenshot({ scale: 'css' }));
  await pagina.waitForTimeout(170);
}
controlla(scattiGif.some((s) => !s.equals(scattiGif[0])), 'la GIF animata si muove');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-prima-foto.png') });

// 5. Avanti con la freccia, una foto dopo l'altra
const attese = Object.fromEntries(immagini.map((i) => [i.nome, i]));
for (const nome of ORDINE_ATTESO.slice(1)) {
  await pagina.keyboard.press('ArrowRight');
  await attendiNome(nome);
  v = await visto();
  if (nome === 'rovinata.jpg') {
    controlla(v.cartolina?.includes('non si apre') && v.cartolina.includes(nome), 'un file rovinato mostra una scheda con una frase semplice', JSON.stringify(v));
    if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '4-rovinata.png') });
  } else if (nome === 'ritratto.HEIC') {
    controlla(v.cartolina?.includes('HEIC') && v.cartolina.includes(nome), 'una foto HEIC, su un browser che non la sa aprire, mostra una scheda che lo spiega', JSON.stringify(v));
  } else {
    const atteso = attese[nome];
    controlla(v.nome === nome && v.misure === atteso.misure && vicino(v.colore, atteso.colore),
      `freccia destra: ${nome}, ${atteso.misure}`, JSON.stringify(v));
  }
  if (nome === 'orientata.jpg' && cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '3-orientata.png') });
}

// All'ultima foto la freccia destra non va oltre, e la manina destra non c'è
await pagina.keyboard.press('ArrowRight');
await pagina.waitForTimeout(150);
controlla((await visto()).titolo === 'rovinata.jpg · Menabò', 'dall\'ultima foto non si va oltre');
controlla(await pagina.locator('#cmd-successiva').isHidden(), 'all\'ultima foto la manina destra si ritira');

// 6. Inizio, Fine, freccia sinistra
await pagina.keyboard.press('Home');
await attendiNome(ORDINE_ATTESO[0]);
controlla((await visto()).nome === ORDINE_ATTESO[0], 'Inizio porta alla prima foto');
controlla(await pagina.locator('#cmd-precedente').isHidden(), 'alla prima foto la manina sinistra si ritira');
await pagina.keyboard.press('ArrowLeft');
await pagina.waitForTimeout(150);
controlla((await visto()).nome === ORDINE_ATTESO[0], 'dalla prima foto non si va indietro');
await pagina.keyboard.press('End');
await attendiNome('rovinata.jpg');
controlla((await visto()).titolo === 'rovinata.jpg · Menabò', 'Fine porta all\'ultima foto');
await pagina.keyboard.press('ArrowLeft');
await attendiNome('ritratto.HEIC');
controlla((await visto()).titolo === 'ritratto.HEIC · Menabò', 'freccia sinistra torna indietro');

// 7. Le manine, per chi usa il mouse
await pagina.mouse.move(640, 400);
await pagina.click('#cmd-precedente');
await attendiNome('orientata.jpg');
controlla((await visto()).nome === 'orientata.jpg', 'la manina sinistra porta alla foto precedente');
await pagina.hover('#cmd-successiva');
controlla(await pagina.locator('#etichetta').textContent() === 'Foto successiva→', 'la manina destra si chiama "Foto successiva", con il tasto freccia accanto');
await pagina.click('#cmd-successiva');
await attendiNome('ritratto.HEIC');
controlla((await visto()).titolo === 'ritratto.HEIC · Menabò', 'la manina destra porta alla foto successiva');

// 8. Mouse fermo: i comandi si ritirano; mouse mosso: tornano
await pagina.mouse.move(640, 300);
await pagina.waitForTimeout(3000);
const ritirati = await pagina.evaluate(() => getComputedStyle(document.querySelector('.comandi')).opacity);
controlla(ritirati === '0', 'con il mouse fermo restano solo la foto e il fondo', ritirati);
await pagina.mouse.move(700, 320);
await pagina.waitForTimeout(500);
controlla(await pagina.evaluate(() => getComputedStyle(document.querySelector('.comandi')).opacity) === '1', 'muovendo il mouse i comandi tornano');

// 9. Scorrendo tutta la cartella si tengono pronte solo poche foto
for (let i = 0; i < 8; i++) await pagina.keyboard.press('ArrowLeft');
for (let i = 0; i < 8; i++) await pagina.keyboard.press('ArrowRight');
await pagina.waitForTimeout(500);
// Dal conto si tolgono le miniature appese al filo e il lavoratore che le prepara
const vivi = await pagina.evaluate(() => window.__indirizziVivi - document.querySelectorAll('.miniatura img').length - 1);
controlla(vivi <= 3, 'in memoria restano al massimo tre foto pronte', `${vivi}`);

// 10. Aprire un'altra cartella dal cassetto nell'angolo
await pagina.evaluate(() => { window.__scelta = { esito: 'cartella', nome: 'Prova' }; });
await pagina.mouse.move(600, 300);
await pagina.click('#cmd-apri');
await attendiNome(ORDINE_ATTESO[0]);
controlla((await visto()).nome === ORDINE_ATTESO[0], 'il cassetto nell\'angolo riapre una cartella dalla prima foto');
// La miniatura di una HEIC che il browser non sa aprire dice HEIC, quella del file rovinato un punto di domanda
await pagina.mouse.move(640, 795);
await pagina.waitForFunction(() => {
  const carta = (n) => document.querySelector(`.miniatura[data-nome="${n}"] .vuota`)?.textContent;
  return carta('ritratto.HEIC') === 'HEIC' && carta('rovinata.jpg') === '?';
}, null, { timeout: 10000 }).then(() => controlla(true, 'sul filo la HEIC ha la carta "HEIC", il file rovinato il punto di domanda'),
  () => controlla(false, 'sul filo la HEIC ha la carta "HEIC", il file rovinato il punto di domanda'));
await contesto.close();

// 11. Senza la scelta della cartella (come su Safari): si scelgono i file.
// I file si passano già in memoria: passati dal disco, Playwright perde quelli con gli accenti nel nome.
const scelti = immagini.filter((i) => !i.nome.startsWith('.'))
  .map((i) => ({ name: i.nome, mimeType: 'application/octet-stream', buffer: Buffer.from(i.bytes) }));
const ridotta = await nuovaPagina();
await ridotta.pagina.addInitScript(() => { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; });
await ridotta.pagina.goto(url);
const [scelta] = await Promise.all([ridotta.pagina.waitForEvent('filechooser'), ridotta.pagina.click('#cmd-apri-grande')]);
controlla(scelta.isMultiple(), 'senza la scelta della cartella si possono scegliere più file');
await scelta.setFiles(scelti);
await ridotta.pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'Àncora animata.gif');
controlla(true, 'dai file scelti compare la prima foto, in ordine di nome');
await ridotta.pagina.keyboard.press('ArrowRight');
await ridotta.pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'foto 1.jpg');
controlla(true, 'e la freccia porta alla successiva');
await ridotta.contesto.close();

// 12. Nessun errore, niente fuori dal computer
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
