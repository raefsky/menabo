// Prova della scelta D14: le immagini molto piccole si ingrandiscono a scatti interi e restano nitide.
//   node strumenti/prova-nitida.mjs
// Usa tre immagini generate nello spazio privato del browser (OPFS):
// una scacchiera di 16 × 16, un disegno di 200 × 100 e una foto di 320 × 240.
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await contesto.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()));
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Piccole');
});
await pagina.goto(url);

await pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const cartella = await radice.getDirectoryHandle('Piccole', { create: true });
  const scrivi = async (nome, tela) => {
    const dati = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
    const w = await (await cartella.getFileHandle(nome, { create: true })).createWritable();
    await w.write(dati);
    await w.close();
  };
  const tela = (w, h) => { const t = document.createElement('canvas'); t.width = w; t.height = h; return t; };
  // 1. Una scacchiera bianca e nera, un quadretto per pixel
  const a = tela(16, 16);
  const ga = a.getContext('2d');
  ga.fillStyle = '#fff'; ga.fillRect(0, 0, 16, 16);
  ga.fillStyle = '#000';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + y) % 2) ga.fillRect(x, y, 1, 1);
  await scrivi('1 scacchiera.png', a);
  // 2. Un disegno largo, sempre piccolo
  const b = tela(200, 100);
  const gb = b.getContext('2d');
  gb.fillStyle = '#c33'; gb.fillRect(0, 0, 200, 100);
  gb.fillStyle = '#ff0'; gb.fillRect(50, 25, 100, 50);
  await scrivi('2 disegno.png', b);
  // 3. Una foto normale, più grande del limite
  const c = tela(320, 240);
  const gc = c.getContext('2d');
  gc.fillStyle = '#36c'; gc.fillRect(0, 0, 320, 240);
  await scrivi('3 foto.png', c);
});

const attendiFoto = (nome) => pagina.waitForFunction((n) => {
  const f = document.getElementById('foto');
  return !f.hidden && f.dataset.nome === n && f.complete && f.naturalWidth > 0;
}, nome, { timeout: 10000 });
const stato = () => pagina.evaluate(() => {
  const f = document.getElementById('foto');
  return { scala: Number(f.dataset.scala), nitida: f.classList.contains('nitida'), resa: getComputedStyle(f).imageRendering, w: f.getBoundingClientRect().width };
});

await pagina.click('#cmd-apri-grande');
await pagina.waitForSelector('.miniatura[data-indice="0"]');
await pagina.dblclick('.miniatura[data-indice="0"]');
await attendiFoto('1 scacchiera.png');
await pagina.waitForTimeout(300);

// La scacchiera: 16 pixel in una finestra di 800 - 32 = 768 → 48 volte esatte
let s = await stato();
controlla(s.scala === 48, 'la scacchiera si ingrandisce a scatti interi', `${s.scala}`);
controlla(s.nitida && s.resa === 'pixelated', 'e si mostra senza sfumare i bordi', s.resa);
controlla(s.w === 16 * 48, 'occupa 768 pixel', `${s.w}`);

// Controllo sui pixel veri: dentro la foto ci sono solo bianco e nero, nessun grigio
const scatto = await pagina.screenshot({ clip: { x: 640 - 100, y: 400 - 100, width: 200, height: 200 } });
const grigi = await pagina.evaluate(async (b64) => {
  const img = new Image();
  img.src = 'data:image/png;base64,' + b64;
  await img.decode();
  const t = document.createElement('canvas');
  t.width = img.width; t.height = img.height;
  const g = t.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, t.width, t.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 20 && d[i] < 235) n++;
  return n;
}, scatto.toString('base64'));
controlla(grigi === 0, 'sullo schermo i quadretti hanno bordi netti', `${grigi} pixel grigi`);

// Il contafili porta alla misura vera; il tasto 0 riporta alla misura intera
await pagina.keyboard.press('0');
await pagina.click('#cmd-lente');
s = await stato();
controlla(s.scala === 1 && !s.nitida, 'alla misura vera non serve la nitidezza', `${s.scala}`);
await pagina.keyboard.press('0');
s = await stato();
controlla(s.scala === 48, 'il tasto 0 la riporta a 48 volte', `${s.scala}`);

// Il disegno di 200 × 100: (1280 - 32) / 200 = 6,24 e (800 - 32) / 100 = 7,68 → 6 volte
await pagina.keyboard.press('ArrowRight');
await attendiFoto('2 disegno.png');
await pagina.waitForTimeout(200);
s = await stato();
controlla(s.scala === 6 && s.nitida, 'il disegno piccolo si ingrandisce 6 volte, nitido', `${s.scala}`);

// La foto di 320 × 240 resta com'era: riempie la finestra e si sfuma come le altre
await pagina.keyboard.press('ArrowRight');
await attendiFoto('3 foto.png');
await pagina.waitForTimeout(200);
s = await stato();
const adatta = Math.min((1280 - 32) / 320, (800 - 32) / 240);
controlla(Math.abs(s.scala - adatta) < 1e-3 && !s.nitida, 'una foto più grande si adatta come prima', `${s.scala}`);

controlla(errori.length === 0, 'nessun errore nella console', errori.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli falliti` : '\nTutti i controlli sono passati');
process.exit(falliti ? 1 : 0);
