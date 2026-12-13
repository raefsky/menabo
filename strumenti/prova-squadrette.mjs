// Prova della tappa 14: le squadrette e le forme dei timbri (D32, D33).
//   node strumenti/prova-squadrette.mjs [cartella-per-le-foto]
// La foto di prova ha quattro quarti di colori diversi: guardando il colore al centro della copia
// si capisce quale parte è stata tenuta. Si provano le forme nella scheda del timbro, le squadre
// trascinate, il taglio spostato, la tastiera, le forme sul banco, la rotazione con una forma,
// annullare e ripetere, e la copia salvata alla misura della forma. L'originale non deve cambiare.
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
const vicino = (a, b, tolleranza = 3) => Math.abs(a - b) <= tolleranza;

const { server, url } = await servi();
const browser = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } });
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1 });
const usciti = [];
await contesto.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === '127.0.0.1') return route.continue();
  usciti.push(u.href);
  return route.abort();
});
await contesto.addInitScript(() => {
  window.showDirectoryPicker = async () => {
    const nome = window.__prossima || 'Foto';
    window.__prossima = null;
    return (await navigator.storage.getDirectory()).getDirectoryHandle(nome, { create: true });
  };
});
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.goto(url);

// "quarti.png": 1200 × 600. In alto a sinistra rosso, in alto a destra blu, in basso a sinistra verde, in basso a destra giallo
await pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const cartella = await radice.getDirectoryHandle('Foto', { create: true });
  await radice.getDirectoryHandle('Copie', { create: true });
  const t = document.createElement('canvas'); t.width = 1200; t.height = 600;
  const g = t.getContext('2d');
  g.fillStyle = 'rgb(220,30,30)'; g.fillRect(0, 0, 600, 300);
  g.fillStyle = 'rgb(30,60,220)'; g.fillRect(600, 0, 600, 300);
  g.fillStyle = 'rgb(30,170,60)'; g.fillRect(0, 300, 600, 300);
  g.fillStyle = 'rgb(240,210,30)'; g.fillRect(600, 300, 600, 300);
  const f = await (await cartella.getFileHandle('quarti.png', { create: true })).createWritable();
  await f.write(await new Promise((ok) => t.toBlob(ok, 'image/png'))); await f.close();
});
const impronta = () => pagina.evaluate(async () => {
  const f = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Foto')).getFileHandle('quarti.png');
  const h = await crypto.subtle.digest('SHA-256', await (await f.getFile()).arrayBuffer());
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
});
const improntaIniziale = await impronta();

// Il colore che si vede al centro del "dopo", in parole
const coloreAlCentro = () => pagina.evaluate(() => {
  const t = document.getElementById('dopo');
  const [r, g, b] = t.getContext('2d').getImageData(Math.floor(t.width / 2), Math.floor(t.height / 2), 1, 1).data;
  if (r > 200 && g > 180 && b < 90) return 'giallo';
  if (r > 180 && g < 80) return 'rosso';
  if (b > 180 && r < 80) return 'blu';
  if (g > 140 && r < 80 && b < 100) return 'verde';
  return `${r},${g},${b}`;
});
const misure = () => pagina.evaluate(() => {
  const t = document.getElementById('dopo');
  return { w: Number(t.dataset.larghezzaFinale), h: Number(t.dataset.altezzaFinale) };
});
const avviso = () => pagina.evaluate(() => (document.getElementById('avviso-taglio').hidden ? '' : document.getElementById('avviso-taglio').textContent));
const riquadro = (sel) => pagina.locator(sel).boundingBox();
// Trascina da un punto del "dopo" (in frazioni) a un altro
async function trascina(sel, verso) {
  const b = await riquadro(sel);
  const d = await riquadro('#dopo');
  // Le squadre si prendono per il cartone, vicino all'angolo; il taglio nel mezzo
  const da = sel === '#taglio' ? { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    : sel.includes('basso') ? { x: b.x + b.width - 6, y: b.y + b.height - 6 } : { x: b.x + 6, y: b.y + 6 };
  await pagina.mouse.move(da.x, da.y);
  await pagina.mouse.down();
  await pagina.mouse.move(da.x + verso.dx * d.width / 2, da.y + verso.dy * d.height / 2, { steps: 6 });
  await pagina.mouse.move(da.x + verso.dx * d.width, da.y + verso.dy * d.height, { steps: 6 });
  await pagina.mouse.up();
}
const scelte = () => pagina.evaluate(() => [...document.querySelectorAll('#elenco-forme .forma')].map((b) => b.textContent + (b.getAttribute('aria-checked') === 'true' ? '*' : '')));

// ---------- 1. Le forme nella scheda del timbro ----------
await pagina.click('#cmd-nuovo-timbro');
await pagina.fill('#timbro-nome', 'Blog');
await pagina.evaluate(() => { window.__prossima = 'Copie'; });
await pagina.click('#cmd-timbro-cartella');
await pagina.waitForFunction(() => document.getElementById('timbro-cartella').textContent.includes('Copie'));
controlla(await pagina.locator('.forme-timbro').isVisible() && await pagina.locator('#timbro-forme').isHidden(), 'nella scheda del timbro c\'è il posto per le forme, ancora vuoto');
await pagina.fill('#forma-nome', 'Copertina');
await pagina.fill('#forma-larghezza', '400');
await pagina.click('#cmd-aggiungi-forma');
controlla((await pagina.textContent('#timbro-errore')).includes('in pixel interi da 16 a 10.000') && await pagina.evaluate(() => document.activeElement.id) === 'forma-altezza', 'senza altezza la scheda la chiede');
await pagina.fill('#forma-altezza', '400');
await pagina.press('#forma-altezza', 'Enter');
controlla(await pagina.locator('#scheda-timbro').isVisible() && JSON.stringify(await pagina.evaluate(() => [...document.querySelectorAll('#timbro-forme li span')].map((s) => s.textContent))) === '["Copertina, 400 × 400"]', 'Invio aggiunge la forma, e la scheda resta aperta');
await pagina.fill('#forma-nome', 'copertina');
await pagina.fill('#forma-larghezza', '100');
await pagina.fill('#forma-altezza', '100');
await pagina.click('#cmd-aggiungi-forma');
controlla((await pagina.textContent('#timbro-errore')).includes('già una forma con questo nome'), 'due forme con lo stesso nome non si possono avere');
await pagina.fill('#forma-nome', '');
await pagina.fill('#forma-larghezza', '1200');
await pagina.fill('#forma-altezza', '300');
await pagina.click('#modulo-timbro button[value="fatto"]'); // la forma scritta si aggiunge da sola
await pagina.waitForFunction(() => !document.getElementById('scheda-timbro').open);
await pagina.reload();
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 1);
await pagina.click('#timbri .timbro', { modifiers: ['Alt'] });
controlla(JSON.stringify(await pagina.evaluate(() => [...document.querySelectorAll('#timbro-forme li span')].map((s) => s.textContent))) === '["Copertina, 400 × 400","1200 × 300, 1200 × 300"]', 'dopo aver ricaricato la pagina il timbro ha le sue due forme; senza nome, la forma si chiama con la sua misura', await pagina.evaluate(() => [...document.querySelectorAll('#timbro-forme li span')].map((s) => s.textContent).join('|')));
await pagina.click('#modulo-timbro button[value="lascia"]');

// ---------- 2. Le squadrette ----------
await pagina.click('#cmd-apri-grande');
await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
await pagina.keyboard.press('1');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').complete && document.getElementById('foto').dataset.nome === 'quarti.png');
await pagina.mouse.move(640, 300);
await pagina.click('#cmd-sistema');
await pagina.click('#cmd-squadrette');
controlla(await pagina.locator('#squadre').isVisible() && await pagina.locator('#forme').isVisible() && await pagina.getAttribute('#cmd-squadrette', 'aria-pressed') === 'true', 'l\'attrezzo «Squadrette» mette le squadre sulla foto e la fila delle forme');
controlla(JSON.stringify(await scelte()) === '["Libera*","Blog · Copertina","Blog · 1200 × 300"]', 'le forme sono «Libera» e quelle del timbro della foto', JSON.stringify(await scelte()));
controlla(await pagina.textContent('#misura-taglio') === '1200 × 600 pixel' && await pagina.evaluate(() => document.activeElement.id) === 'taglio', 'all\'inizio il taglio è la foto intera, e la tastiera è sul taglio', await pagina.textContent('#misura-taglio') + ' / ' + await pagina.evaluate(() => document.activeElement.id + document.activeElement.className));
await trascina('.squadra-l.alto', { dx: 0.5, dy: 0.5 });
let m = await misure();
controlla(vicino(m.w, 600, 8) && vicino(m.h, 300, 8), 'trascinando la squadra in alto a sinistra fino al centro, resta il quarto in basso a destra', JSON.stringify(m));
controlla((await avviso()).startsWith('Tagliata con le squadrette, la foto diventa'), 'l\'avviso dice la misura nuova', await avviso());
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-squadrette.png') });
await pagina.click('#cmd-squadrette');
controlla(await coloreAlCentro() === 'giallo' && await pagina.locator('#squadre').isHidden(), 'messe via le squadrette, il «dopo» mostra solo il quarto giallo');
await pagina.click('#cmd-annulla');
m = await misure();
controlla(m.w === 1200 && m.h === 600, 'annulla riporta la foto intera');
await pagina.click('#cmd-ripeti');
m = await misure();
controlla(vicino(m.w, 600, 8) && vicino(m.h, 300, 8) && await coloreAlCentro() === 'giallo', 'ripeti rimette il taglio');

// Spostare il taglio, trascinandolo da dentro
await pagina.click('#cmd-squadrette');
await trascina('#taglio', { dx: -0.5, dy: 0 });
await pagina.click('#cmd-squadrette');
const dopoSpostato = await misure();
controlla(await coloreAlCentro() === 'verde' && vicino(dopoSpostato.w, m.w, 2) && vicino(dopoSpostato.h, m.h, 2), 'trascinato da dentro, il taglio si sposta senza cambiare misura: ora è verde');
await pagina.click('#cmd-squadrette');
await trascina('#taglio', { dx: -0.4, dy: 0 });
const posizione = await pagina.evaluate(() => document.getElementById('taglio').style.left);
controlla(posizione === '0%', 'il taglio non esce dalla foto', posizione);

// La tastiera: le frecce spostano, con le maiuscole allargano; tenendo premuto è un passo solo
for (let i = 0; i < 10; i++) await pagina.keyboard.press('ArrowUp');
await pagina.keyboard.press('Shift+ArrowRight');
const dopoTasti = await pagina.evaluate(() => ({ top: document.getElementById('taglio').style.top, w: Number(document.getElementById('dopo').dataset.larghezzaFinale) }));
controlla(dopoTasti.top === '40%' && vicino(dopoTasti.w, m.w + 12, 3), 'dieci frecce in su spostano il taglio del 10%, maiuscole e freccia a destra lo allargano', JSON.stringify(dopoTasti));
await pagina.click('#cmd-annulla');
const annullati = await pagina.evaluate(() => ({ top: document.getElementById('taglio').style.top, w: Number(document.getElementById('dopo').dataset.larghezzaFinale) }));
controlla(annullati.top === '50%' && vicino(annullati.w, m.w, 2), 'i colpi di seguito sono un passo solo: un «annulla» li toglie tutti', JSON.stringify(annullati));
await pagina.click('#cmd-ripeti');
await pagina.focus('#taglio');

// ---------- 3. Le forme sul banco ----------
await pagina.click('#elenco-forme .forma:has-text("Copertina")');
m = await misure();
controlla(m.w === 400 && m.h === 400 && (await avviso()) === 'Con la forma Copertina, la foto diventa 400 × 400 pixel.', 'scelta la forma Copertina, la copia sarà 400 × 400', await avviso());
const quadrato = async () => { const b = await riquadro('#taglio'); return vicino(b.width, b.height, 2); };
controlla(await quadrato(), 'e il taglio è quadrato');
controlla(JSON.stringify(await scelte()) === '["Libera","Blog · Copertina*","Blog · 1200 × 300"]', 'la forma scelta è segnata');
await trascina('.squadra-l.basso', { dx: -0.1, dy: 0.3 });
controlla(await quadrato() && (await misure()).w === 400, 'trascinando una squadra, il taglio resta quadrato');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-forma.png') });
const stile = () => pagina.evaluate(() => { const s = document.getElementById('taglio').style; return [s.left, s.top, s.width, s.height].map((v) => Number.parseFloat(v).toFixed(2)).join(); });
const primaDiGirare = await stile();
await pagina.click('#cmd-ruota-destra');
controlla(await quadrato() && (await misure()).w === 400 && (await misure()).h === 400, 'girando la foto, la forma resta quella');
await pagina.click('#elenco-forme .forma:has-text("1200")');
m = await misure();
controlla(m.w === 1200 && m.h === 300, 'cambiando forma, cambia la misura della copia');
const b1 = await riquadro('#taglio');
controlla(vicino(b1.width / b1.height, 4, 0.1), 'e le proporzioni del taglio', `${b1.width}/${b1.height}`);
await pagina.click('#cmd-annulla');
controlla(JSON.stringify(await scelte()) === '["Libera","Blog · Copertina*","Blog · 1200 × 300"]', 'annullando, torna anche la forma di prima');
await pagina.click('#cmd-ruota-sinistra');
controlla(await stile() === primaDiGirare, 'girando a destra e poi a sinistra, il taglio torna uguale, senza ingrandirsi', `${primaDiGirare} → ${await stile()}`);

// ---------- 4. Salvare la copia ----------
await pagina.click('#cmd-salva');
await pagina.waitForFunction(() => /^Peserà/.test(document.getElementById('salva-peso').textContent));
controlla(await pagina.textContent('#salva-dove') === 'Nasce nella cartella Copie.', 'la copia va nella cartella del timbro');
await pagina.click('#scheda-salva label:has-text("PNG") span');
await pagina.click('#cmd-salva-copia');
await pagina.waitForFunction(() => /Fatto/.test(document.getElementById('biglietto')?.textContent || ''));
const sovrapposti = await pagina.evaluate(() => {
  const a = document.getElementById('biglietto').getBoundingClientRect(), b = document.getElementById('forme').getBoundingClientRect();
  return a.bottom > b.top && a.top < b.bottom && a.right > b.left && a.left < b.right;
});
controlla(!sovrapposti, 'il biglietto «Fatto» non copre la fila delle forme');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '3-salvata.png') });
const copia = await pagina.evaluate(async () => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Copie');
  for await (const [nome, h] of d.entries()) {
    const b = await createImageBitmap(await h.getFile());
    const t = new OffscreenCanvas(b.width, b.height); t.getContext('2d').drawImage(b, 0, 0);
    const [r, g, bl] = t.getContext('2d').getImageData(b.width / 2, b.height / 2, 1, 1).data;
    return { nome, w: b.width, h: b.height, colore: g > 140 && r < 80 && bl < 100 ? 'verde' : `${r},${g},${bl}` };
  }
  return null;
});
controlla(copia && copia.w === 400 && copia.h === 400, 'la copia salvata è 400 × 400', JSON.stringify(copia));
controlla(copia && copia.colore === 'verde', 'e contiene la parte tagliata (il verde)', copia && copia.colore);

// ---------- 5. Libera, Esc e la foto originale ----------
await pagina.click('#elenco-forme .forma:has-text("Libera")');
m = await misure();
controlla(m.w !== 400 && (await avviso()).startsWith('Tagliata con le squadrette'), 'con «Libera» la copia torna alla misura del taglio', JSON.stringify(m));
await pagina.keyboard.press('Escape');
controlla(await pagina.locator('#squadre').isHidden() && await pagina.locator('#banco-lavoro').isVisible(), 'Esc mette via prima le squadrette');
await pagina.keyboard.press('Escape');
controlla(await pagina.locator('#conferma-lascia').isVisible(), 'poi, con un taglio non salvato, chiede prima di lasciare');
await pagina.click('#conferma-lascia button[value="lascia"]');
controlla(await impronta() === improntaIniziale, 'la foto originale non è cambiata, byte per byte');

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
