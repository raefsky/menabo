// Prova della tappa 5: il modo ridotto, come su Safari e Firefox.
//   node strumenti/prova-ridotta.mjs [cartella-per-le-foto]
// Le prove girano in Chromium: qui si tolgono le funzioni che Safari e Firefox non hanno
// (la scelta della cartella vera e propria, e a richiesta lavoratore, tela fuori schermo,
// schermo intero) e si controlla che l'app se la cavi. Safari vero va provato a mano.
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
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

const { server, url } = await servi();
const browser = await chromium.launch();
const errori = [];
const usciti = [];

async function nuovaPagina(togli = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1 });
  await contesto.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1') return route.continue();
    usciti.push(u.href);
    return route.abort();
  });
  await contesto.addInitScript((togli) => {
    delete window.showDirectoryPicker;
    delete Window.prototype.showDirectoryPicker;
    if (togli.lavoratore) { delete window.OffscreenCanvas; delete window.Worker; }
    if (togli.schermo) Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
  }, togli);
  const pagina = await contesto.newPage();
  pagina.on('pageerror', (e) => errori.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await pagina.goto(url);
  return { contesto, pagina };
}

// Le immagini di prova, scritte su disco in una cartella con una sottocartella
const { contesto: c0, pagina: p0 } = await nuovaPagina();
await p0.addScriptTag({ path: join(qui, 'prova/genera.js') });
const immagini = await p0.evaluate(() => window.generaImmaginiProva());
await c0.close();
const base = mkdtempSync(join(tmpdir(), 'menabo-ridotta-'));
const cartella = join(base, 'Disegni di prova');
mkdirSync(join(cartella, 'sottocartella'), { recursive: true });
// Senza accenti nei nomi: passando una cartella dal disco, Playwright consegna vuoti i file con gli accenti.
// È un limite dello strumento di prova; i nomi con gli accenti sono provati in prova-prima-foto.mjs.
const senzaAccenti = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
for (const i of immagini) i.nome = senzaAccenti(i.nome);
for (const { nome, bytes } of immagini) writeFileSync(join(cartella, nome), Buffer.from(bytes));
writeFileSync(join(cartella, 'sottocartella', 'dentro.png'), Buffer.from(immagini[1].bytes));
const vuota = join(base, 'Senza immagini');
mkdirSync(vuota);
writeFileSync(join(vuota, 'note.txt'), 'niente');
const ATTESE = immagini.filter((i) => !i.nome.startsWith('.') && i.nome !== 'note.txt').map((i) => i.nome).sort(new Intl.Collator('it', { numeric: true, sensitivity: 'base' }).compare);

async function scegli(pagina, percorso) {
  const [finestra] = await Promise.all([pagina.waitForEvent('filechooser'), pagina.click('#cmd-apri-grande')]);
  await finestra.setFiles(percorso);
  return finestra;
}

const nomiSulProvino = () => pagina.evaluate(() => [...document.querySelectorAll('.miniatura')].sort((a, b) => a.dataset.indice - b.dataset.indice).map((m) => m.dataset.nome));
const sceltaSulProvino = () => pagina.evaluate(() => document.querySelector('.miniatura[aria-selected="true"]')?.dataset.nome);

// 1. Il tavolo spiega il pulsante «Carica»
let { contesto, pagina } = await nuovaPagina();
controlla(await pagina.locator('#nota-carica').isVisible(), 'il tavolo spiega che le immagini restano sul computer anche se il pulsante dice «Carica»');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-tavolo-ridotto.png') });

// 2. Una cartella senza immagini
await scegli(pagina, vuota);
await pagina.waitForFunction(() => document.getElementById('invito').textContent.includes('non ci sono immagini'));
controlla((await pagina.locator('#invito').textContent()).startsWith('Nella cartella Senza immagini non ci sono immagini.'), 'una cartella senza immagini lo dice, con il suo nome');

// 3. La cartella di prova: il provino
const finestra = await scegli(pagina, cartella);
controlla(finestra.isMultiple(), 'la finestra permette di scegliere una cartella intera');
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura').length > 0);
const elenco = await nomiSulProvino();
controlla(JSON.stringify(elenco) === JSON.stringify(ATTESE), 'sul provino ci sono tutte le immagini della cartella, in ordine di nome, senza la sottocartella e senza i file nascosti', elenco.join(' | '));
controlla((await pagina.locator('#nota-provino').textContent()).startsWith(`Dalla cartella Disegni di prova, ${ATTESE.length} immagini.`), 'la nota dice la cartella e quante immagini', await pagina.locator('#nota-provino').textContent());
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura img').length === 6, null, { timeout: 10000 })
  .then(() => controlla(true, 'le miniature si preparano, in tutti i formati'), () => controlla(false, 'le miniature si preparano, in tutti i formati'));
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-cartella-ridotta.png') });

// In camera oscura le frecce passano da una foto all'altra
await pagina.keyboard.press('Enter');
await pagina.waitForFunction((n) => document.title === `${n} · Menabò`, ATTESE[0]);
await pagina.keyboard.press('ArrowRight');
await pagina.waitForFunction((n) => document.title === `${n} · Menabò`, ATTESE[1]);
controlla(true, 'in camera oscura le frecce passano alla foto successiva');
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('visore').hidden);

// 4. Chiudere la finestra senza scegliere non cambia niente
// Chi chiude la finestra senza scegliere non manda nessun file: qui la finestra resta senza risposta
await Promise.all([pagina.waitForEvent('filechooser'), pagina.click('#cmd-apri')]);
await pagina.waitForTimeout(200);
controlla(JSON.stringify(await nomiSulProvino()) === JSON.stringify(ATTESE) && await sceltaSulProvino() === ATTESE[1], 'chiudere la finestra senza scegliere lascia il provino com\'era');

// 5. Il pizzico del trackpad di Safari arriva come "gesto"
await pagina.dblclick('.miniatura[data-nome="foto 1.jpg"]');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'foto 1.jpg' && document.getElementById('foto').dataset.scala);
const scalaPrima = await pagina.evaluate(() => Number(document.getElementById('foto').dataset.scala));
await pagina.evaluate(() => {
  const visore = document.getElementById('visore');
  const gesto = (tipo, scale) => Object.assign(new Event(tipo, { bubbles: true, cancelable: true }), { scale, clientX: 640, clientY: 400 });
  visore.dispatchEvent(gesto('gesturestart', 1));
  visore.dispatchEvent(gesto('gesturechange', 1.5));
  visore.dispatchEvent(gesto('gesturechange', 2));
  visore.dispatchEvent(gesto('gestureend', 2));
});
const scalaDopo = await pagina.evaluate(() => Number(document.getElementById('foto').dataset.scala));
controlla(Math.abs(scalaDopo / scalaPrima - 2) < 0.01, 'il pizzico sul trackpad di Safari ingrandisce', `${(scalaDopo / scalaPrima).toFixed(2)} volte`);
await contesto.close();

// 6. Senza lavoratore e tela fuori schermo: niente miniature, ma tutto il resto funziona
({ contesto, pagina } = await nuovaPagina({ lavoratore: true, schermo: true }));
await scegli(pagina, cartella);
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura').length > 0);
await pagina.waitForTimeout(500);
const carte = await pagina.evaluate(() => ({ img: document.querySelectorAll('.miniatura img').length, vuote: document.querySelectorAll('.miniatura .vuota').length }));
controlla(carte.img === 0 && carte.vuote >= 5, 'senza lavoratore il provino mostra carte vuote, e si usa lo stesso', JSON.stringify(carte));
await pagina.dblclick('.miniatura[data-nome="foto 2.png"]');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'foto 2.png');
controlla(true, 'un doppio clic sulla carta vuota apre la sua foto');
controlla(await pagina.locator('#cmd-schermo').count() === 0, 'dove lo schermo intero non c\'è, non c\'è nemmeno il suo comando');
await contesto.close();

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));

rmSync(base, { recursive: true, force: true });
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
