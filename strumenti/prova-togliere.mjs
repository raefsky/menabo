// Prova della tappa 18e: togliere una foto direttamente dal collage, e rimetterla.
//   node strumenti/prova-togliere.mjs
// Usa le otto foto disegnate di strumenti/visi.mjs. Al passaggio del mouse su una foto compare «togli»;
// la foto esce e il collage si rifà con una foto in meno; «Rimettila» la fa tornare.
// Con due foto sole non si toglie più niente.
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
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await contesto.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()));
await contesto.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Visi', { create: true });
});
const pagina = await contesto.newPage();
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.goto(url);
await scriviVisi(pagina);

const pronto = () => pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.affinato, null, { timeout: 90000 });
const nomi = () => pagina.evaluate(() => {
  const tutti = [...document.querySelectorAll('.telaietto')].map((b) => b.getAttribute('aria-label').replace(/^Tieni fuori /, ''));
  return [...document.querySelectorAll('.casella-collage')].map((li) => tutti[Number(li.dataset.i)]).sort();
});

await pagina.click('#cmd-apri-grande');
await pagina.waitForSelector('.miniatura[data-indice="7"]', { state: 'attached' });
await pagina.click('#cmd-collage');
await pronto();
const prima = await nomi();
const bottoni = await pagina.$$eval('.togli-foto', (b) => b.length);
controlla(bottoni === prima.length, 'ogni foto del collage ha il suo «togli»', `${bottoni} su ${prima.length}`);

// Nascosto finché il mouse non passa sopra la foto
const bersaglio = prima.includes('ritratto.jpg') ? 'ritratto.jpg' : prima[0];
const togli = pagina.locator(`.togli-foto[aria-label="Togli ${bersaglio} dal collage"]`);
const opacita = () => togli.evaluate((b) => Number(getComputedStyle(b).opacity));
await pagina.mouse.move(5, 5);
const nascosto = await opacita();
await togli.evaluate((b) => b.parentElement.scrollIntoView());
const li = await togli.evaluate((b) => { const r = b.parentElement.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await pagina.mouse.move(li.x, li.y);
await pagina.waitForTimeout(400);
controlla(nascosto === 0 && (await opacita()) === 1, '«togli» compare solo al passaggio del mouse sulla foto');

await togli.click();
await pronto();
const dopo = await nomi();
const stato = await pagina.evaluate((b) => ({
  nota: document.getElementById('tolta-testo').textContent,
  vista: !document.getElementById('tolta-collage').hidden,
  fuoco: document.activeElement.id,
  premuto: [...document.querySelectorAll('.telaietto')].find((t) => t.getAttribute('aria-label') === `Tieni fuori ${b}`).getAttribute('aria-pressed'),
  quante: document.getElementById('quante-collage').textContent,
}), bersaglio);
controlla(!dopo.includes(bersaglio) && dopo.length === prima.length - 1, 'la foto esce, e il collage si rifà con una foto in meno', `${prima.length} → ${dopo.length}`);
controlla(dopo.every((n) => prima.includes(n)), 'senza mettere un\'altra foto al suo posto');
controlla(stato.vista && stato.nota === `${bersaglio} è uscita dal collage.` && stato.fuoco === 'cmd-rimetti-foto', 'il cartellino lo dice, con «Rimettila» a portata di mano', stato.nota);
controlla(stato.premuto === 'true' && stato.quante === String(dopo.length), 'la sua diapositiva resta fuori e il contatore scende', `${stato.premuto}, ${stato.quante}`);

await pagina.click('#cmd-rimetti-foto');
await pronto();
const rimessa = await nomi();
controlla(JSON.stringify(rimessa) === JSON.stringify(prima), '«Rimettila» rimette la foto, e il collage ha di nuovo le stesse foto', rimessa.join(', '));
controlla(await pagina.$eval('#tolta-collage', (p) => p.hidden), 'e la nota sparisce');

// Con due foto sole non si toglie più niente
while (!(await pagina.$eval('#cmd-meno-foto', (b) => b.disabled))) await pagina.click('#cmd-meno-foto');
await pronto();
controlla((await pagina.$$eval('.togli-foto', (b) => b.length)) === 0, 'con due foto sole «togli» non c\'è');

controlla(!errori.length, 'nessun errore nella console', [...new Set(errori)].join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli falliti.` : '\nTutto a posto.');
process.exit(falliti ? 1 : 0);
