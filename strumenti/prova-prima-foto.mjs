// Prova della tappa 2 (aggiornata alla tappa 8): aprire una cartella, vedere il provino sul tavolo,
// portare una foto in camera oscura e scorrere con le frecce.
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

// 1. Il tavolo invita ad aprire una cartella
controlla(await pagina.locator('#invito').textContent() === 'Il tavolo è pronto.Apri una cartella per cominciare.', 'il tavolo invita ad aprire una cartella');
controlla(await pagina.locator('#cmd-apri-grande').isVisible(), 'sul tavolo c\'è il cassetto grande');
controlla(await pagina.locator('#nota-carica').isHidden(), 'su Chrome ed Edge non serve la nota sul pulsante «Carica»');
await pagina.hover('#cmd-apri-grande');
controlla(await pagina.locator('#etichetta').textContent() === 'Apri una cartella', 'il cassetto si chiama "Apri una cartella"');

// 2. Annullare la scelta non cambia niente
await pagina.evaluate(() => { window.__scelta = { esito: 'annulla' }; });
await pagina.click('#cmd-apri-grande');
await pagina.waitForTimeout(200);
controlla(await pagina.locator('#visore').isHidden() && await pagina.locator('#invito-zona').isVisible(), 'chiudere la finestra senza scegliere lascia il tavolo com\'era');

// 3. Una cartella senza immagini
await pagina.evaluate(() => { window.__scelta = { esito: 'cartella', nome: 'Senza immagini' }; });
await pagina.click('#cmd-apri-grande');
await pagina.waitForFunction(() => document.getElementById('invito').textContent.includes('non ci sono immagini'));
controlla((await pagina.locator('#invito').textContent()).startsWith('Nella cartella Senza immagini non ci sono immagini.'), 'una cartella senza immagini lo dice con una frase semplice');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-senza-immagini.png') });

// 4. La cartella di prova: il provino sul tavolo (decisione D20)
await pagina.evaluate(() => { window.__scelta = { esito: 'cartella', nome: 'Prova' }; });
await pagina.click('#cmd-apri-grande');
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura').length > 0);
const sulProvino = await pagina.evaluate(() => ({
  nomi: [...document.querySelectorAll('.miniatura')].sort((a, b) => a.dataset.indice - b.dataset.indice).map((m) => m.dataset.nome),
  scelta: document.querySelector('.miniatura[aria-selected="true"]')?.dataset.nome,
  fuoco: document.activeElement?.dataset?.nome,
  nota: document.getElementById('nota-provino').textContent,
  titolo: document.title,
}));
controlla(JSON.stringify(sulProvino.nomi) === JSON.stringify(ORDINE_ATTESO), 'aprendo la cartella si vede il provino, in ordine di nome, senza file nascosti né sottocartelle', sulProvino.nomi.join(', '));
controlla(sulProvino.scelta === ORDINE_ATTESO[0] && sulProvino.fuoco === ORDINE_ATTESO[0], 'la prima foto è già scelta, e la tastiera è pronta su di lei');
controlla(sulProvino.nota.startsWith('Dalla cartella Prova, 8 immagini.'), 'una nota a matita dice la cartella e quante immagini', sulProvino.nota);
controlla(sulProvino.titolo === 'Prova · Menabò', 'il titolo della finestra dice la cartella', sulProvino.titolo);
controlla(await pagina.locator('#visore').isHidden() && await pagina.locator('#cmd-oscura').isVisible(), 'la camera oscura aspetta: c\'è la sua porta');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-provino.png') });

// Le frecce spostano la scelta sul provino; Invio porta la foto in camera oscura
await pagina.keyboard.press('ArrowRight');
controlla(await pagina.evaluate(() => document.querySelector('.miniatura[aria-selected="true"]').dataset.nome) === ORDINE_ATTESO[1], 'la freccia destra sceglie la foto accanto sul provino');
await pagina.keyboard.press('ArrowLeft');
await pagina.keyboard.press('Enter');
await attendiNome(ORDINE_ATTESO[0]);
let v = await visto();
controlla(v.nome === 'Àncora animata.gif', 'Invio porta la foto scelta in camera oscura', v.nome);
controlla(v.titolo === 'Àncora animata.gif · Menabò', 'il titolo della finestra dice il nome della foto', v.titolo);
controlla(await pagina.locator('#contatore').textContent() === '1 di 8', 'in camera oscura il contatore dice a che punto sei');
controlla(await pagina.evaluate(() => getComputedStyle(document.getElementById('tavolo')).visibility === 'hidden' && document.getElementById('tavolo').inert), 'il tavolo non si vede e non si raggiunge con la tastiera');
const fondo = await pagina.evaluate(() => getComputedStyle(document.getElementById('visore')).backgroundColor);
const [fr, fg, fb] = fondo.match(/\d+/g).map(Number);
controlla(fr === fg && fg === fb, 'intorno alla foto il fondo è neutro, senza rosso', fondo);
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
// Dal conto si tolgono le miniature del provino e il lavoratore che le prepara
const vivi = await pagina.evaluate(() => window.__indirizziVivi - document.querySelectorAll('.miniatura img').length - 1);
controlla(vivi <= 3, 'in memoria restano al massimo tre foto pronte', `${vivi}`);

// 10. Esc riporta al tavolo, con la foto che stavi guardando già scelta
const guardata = (await visto()).nome || (await visto()).cartolina;
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('visore').hidden);
const ritorno = await pagina.evaluate(() => ({ scelta: document.querySelector('.miniatura[aria-selected="true"]')?.dataset.nome, fuoco: document.activeElement?.dataset?.nome, titolo: document.title }));
controlla(guardata.includes(ritorno.scelta) && ritorno.fuoco === ritorno.scelta, 'Esc riporta al tavolo, e sul provino è scelta la foto che guardavi', JSON.stringify(ritorno));
controlla(ritorno.titolo === 'Prova · Menabò', 'tornando al tavolo il titolo torna alla cartella');
const viviAlTavolo = await pagina.evaluate(() => window.__indirizziVivi - document.querySelectorAll('.miniatura img').length - 1);
controlla(viviAlTavolo === 0, 'al tavolo nessuna foto grande resta in memoria', `${viviAlTavolo}`);
// Il doppio clic su una foto del provino la porta in camera oscura; il nastro riporta al tavolo
await pagina.dblclick(`.miniatura[data-nome="foto 2.png"]`);
await attendiNome('foto 2.png');
controlla((await visto()).nome === 'foto 2.png', 'il doppio clic su una foto del provino la porta in camera oscura');
await pagina.mouse.move(300, 300);
await pagina.click('#cmd-tavolo');
controlla(await pagina.locator('#visore').isHidden() && await pagina.evaluate(() => document.querySelector('.miniatura[aria-selected="true"]').dataset.nome) === 'foto 2.png', 'il nastro «torna al tavolo» riporta al provino');
// La porta della camera oscura apre la foto scelta
await pagina.click('#cmd-oscura');
await attendiNome('foto 2.png');
controlla((await visto()).nome === 'foto 2.png', 'la porta «Camera oscura» apre la foto scelta');
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('visore').hidden);

// 11. Aprire un'altra cartella dal cassetto nell'angolo
await pagina.evaluate(() => { window.__scelta = { esito: 'cartella', nome: 'Prova' }; });
await pagina.click('#cmd-apri');
await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]')?.dataset.indice === '0');
controlla(await pagina.evaluate(() => document.querySelector('.miniatura[aria-selected="true"]').dataset.nome) === ORDINE_ATTESO[0], 'il cassetto nell\'angolo riapre una cartella, con la prima foto scelta');
// La miniatura di una HEIC che il browser non sa aprire dice HEIC, quella del file rovinato un punto di domanda
await pagina.waitForFunction(() => {
  const carta = (n) => document.querySelector(`.miniatura[data-nome="${n}"] .vuota`)?.textContent;
  return carta('ritratto.HEIC') === 'HEIC' && carta('rovinata.jpg') === '?';
}, null, { timeout: 10000 }).then(() => controlla(true, 'sul provino la HEIC ha la carta "HEIC", il file rovinato il punto di domanda'),
  () => controlla(false, 'sul provino la HEIC ha la carta "HEIC", il file rovinato il punto di domanda'));
await contesto.close();

// La scelta della cartella dove manca (Safari, Firefox) ha la sua prova: prova-ridotta.mjs

// 12. Nessun errore, niente fuori dal computer
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
