// Prova della tappa 12: i posti sul foglio del progetto.
//   node strumenti/prova-posti.mjs [cartella-per-le-foto]
// Le cartelle sono nello spazio privato del browser (OPFS), con immagini generate.
// Si provano: «Disponi» sul foglio aperto; creare, cambiare e togliere i posti; trascinare le foto
// nelle caselle, da una casella all'altra e di nuovo a lato; tutto ricordato dopo aver ricaricato
// la pagina; una foto che esce dal progetto esce dal suo posto; una foto sparita; il modo ridotto.
// I file delle foto non devono cambiare mai.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { servi } from './servi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const cartellaFoto = process.argv[2];
if (cartellaFoto) mkdirSync(cartellaFoto, { recursive: true });

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${!condizione && dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const { server, url } = await servi();
const browser = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } });
const errori = [];
const usciti = [];

async function nuovoContesto(ridotta = false) {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1 });
  await contesto.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1') return route.continue();
    usciti.push(u.href);
    return route.abort();
  });
  await contesto.addInitScript((ridotta) => {
    if (ridotta) { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; return; }
    window.showDirectoryPicker = async () => {
      const nome = window.__prossima || 'Foto';
      window.__prossima = null;
      return (await navigator.storage.getDirectory()).getDirectoryHandle(nome, { create: true });
    };
  }, ridotta);
  const pagina = await contesto.newPage();
  pagina.on('pageerror', (e) => errori.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await pagina.goto(url);
  return { contesto, pagina };
}

let { contesto, pagina } = await nuovoContesto();
await pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const scrivi = async (cartella, nome, colore, w = 120, h = 80) => {
    const t = document.createElement('canvas'); t.width = w; t.height = h;
    const g = t.getContext('2d'); g.fillStyle = colore; g.fillRect(0, 0, w, h);
    const f = await (await cartella.getFileHandle(nome, { create: true })).createWritable();
    await f.write(await new Promise((ok) => t.toBlob(ok, 'image/png'))); await f.close();
  };
  const foto = await radice.getDirectoryHandle('Foto', { create: true });
  await scrivi(foto, 'a mare.png', 'rgb(40,90,200)');
  await scrivi(foto, 'b bosco.png', 'rgb(40,150,60)', 80, 120);
  await scrivi(foto, 'c sole.png', 'rgb(230,190,40)');
  await scrivi(foto, 'd notte.png', 'rgb(30,30,70)');
  const altre = await radice.getDirectoryHandle('Altre', { create: true });
  await scrivi(altre, 'x faro.png', 'rgb(200,50,40)');
});

// ---------- Strumenti ----------
const impronte = () => pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const out = {};
  for (const c of ['Foto', 'Altre']) {
    let d;
    try { d = await radice.getDirectoryHandle(c); } catch { continue; }
    for await (const [nome, h] of d.entries()) {
      if (h.kind !== 'file') continue;
      const b = await (await h.getFile()).arrayBuffer();
      out[`${c}/${nome}`] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
    }
  }
  return out;
});
const ricarica = async () => {
  await pagina.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open('menabo');
    r.onsuccess = () => { const tx = r.result.transaction(['segni', 'progetti'], 'readonly'); tx.objectStore('progetti').getAll(); tx.oncomplete = () => { r.result.close(); ok(); }; };
    r.onerror = () => ok();
  }));
  await pagina.reload();
};
// Il foglio grande in parole: { posto: [nome o '' per casella] } e le foto a lato
const foglio = () => pagina.evaluate(() => {
  const posti = {};
  for (const li of document.querySelectorAll('#posti .posto')) {
    posti[li.querySelector('.nome-posto').textContent] = [...li.querySelectorAll('.casella')].map((c) => {
      const b = c.querySelector('.provina');
      return b ? b.title : '';
    });
  }
  return { posti, lato: [...document.querySelectorAll('#in-attesa .provina')].map((b) => b.title) };
});
const nota = () => pagina.textContent('#nota-disponi');
const casella = (posto, n) => `#posti .posto:has(.nome-posto:text-is("${posto}")) .casella >> nth=${n}`;
const aLato = (nome) => `#in-attesa .provina[title="${nome}"]`;
const nelPosto = (nome) => `#posti .provina[title="${nome}"]`;
async function nuovoPosto(nome, quante) {
  await pagina.click('#cmd-nuovo-posto');
  await pagina.fill('#posto-nome', nome);
  await pagina.fill('#posto-caselle', String(quante));
  await pagina.click('#modulo-posto button[value="fatto"]');
  await pagina.waitForFunction(() => !document.getElementById('scheda-posto').open || !document.getElementById('posto-errore').hidden);
}
async function apriCartella(nome) {
  await pagina.evaluate((c) => { window.__prossima = c; }, nome);
  await pagina.click(await pagina.locator('#cmd-apri-grande').isVisible() ? '#cmd-apri-grande' : '#cmd-apri');
  await pagina.waitForFunction((c) => document.getElementById('nota-provino').textContent.includes(`Dalla cartella ${c}`) && document.querySelector('.miniatura[aria-selected="true"]'), nome);
}
const originali = await impronte();

// ---------- 1. Un progetto con quattro foto ----------
await pagina.click('#cmd-nuovo-progetto');
await pagina.fill('#progetto-nome', 'Episodio 12');
await pagina.click('#modulo-progetto button[value="fatto"]');
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 1);
controlla(await pagina.locator('#fogli .disponi').isVisible(), 'sul foglio aperto c\'è «Disponi»');
await apriCartella('Altre');
await pagina.keyboard.press('p');
await apriCartella('Foto');
for (let i = 0; i < 3; i++) { await pagina.keyboard.press('p'); await pagina.keyboard.press('ArrowRight'); }

// ---------- 2. Il foglio grande ----------
await pagina.click('#fogli .disponi');
await pagina.waitForFunction(() => !document.getElementById('disponi-zona').hidden && document.querySelectorAll('#in-attesa .provina img').length === 4);
let f = await foglio();
controlla(await pagina.locator('#provino-zona').isHidden() && await pagina.textContent('#disponi-titolo') === 'Episodio 12', '«Disponi» allarga il foglio al posto del provino');
controlla(JSON.stringify(f.lato) === '["x faro.png","a mare.png","b bosco.png","c sole.png"]' && !Object.keys(f.posti).length, 'a lato aspettano le quattro foto del progetto; sul foglio ancora nessun posto', JSON.stringify(f));
controlla((await pagina.textContent('#nota-attesa')).includes('Disegna un posto'), 'una frase dice di disegnare un posto');
controlla(await pagina.locator('#cmd-oscura').isHidden(), 'la porta della camera oscura non c\'è mentre si dispone');

// ---------- 3. Creare i posti ----------
await nuovoPosto('', 1);
controlla((await pagina.textContent('#posto-errore')).includes('Scrivi un nome'), 'senza nome la scheda lo chiede');
await pagina.fill('#posto-nome', 'Copertina');
await pagina.fill('#posto-caselle', '0');
await pagina.click('#modulo-posto button[value="fatto"]');
controlla((await pagina.textContent('#posto-errore')).includes('da 1 a 24'), 'zero caselle non si possono avere');
await pagina.fill('#posto-caselle', '1');
await pagina.click('#modulo-posto button[value="fatto"]');
await pagina.waitForFunction(() => !document.getElementById('scheda-posto').open);
await nuovoPosto('Galleria', 3);
await nuovoPosto('copertina', 2);
controlla((await pagina.textContent('#posto-errore')).includes('già un posto con questo nome'), 'due posti con lo stesso nome non si possono avere');
await pagina.click('#modulo-posto button[value="lascia"]');
f = await foglio();
controlla(JSON.stringify(f.posti) === JSON.stringify({ Copertina: [''], Galleria: ['', '', ''] }), 'sul foglio ci sono Copertina con una casella e Galleria con tre, vuote', JSON.stringify(f.posti));
controlla(await pagina.textContent('#posti .posto:has(.nome-posto:text-is("Galleria")) .conta-posto') === '0 di 3', 'ogni posto dice quante caselle sono piene');

// ---------- 4. Trascinare le foto ----------
await pagina.dragAndDrop(aLato('a mare.png'), casella('Copertina', 0));
await pagina.dragAndDrop(aLato('b bosco.png'), casella('Galleria', 0));
await pagina.dragAndDrop(aLato('c sole.png'), casella('Galleria', 1));
f = await foglio();
controlla(JSON.stringify(f.posti) === JSON.stringify({ Copertina: ['a mare.png'], Galleria: ['b bosco.png', 'c sole.png', ''] }) && JSON.stringify(f.lato) === '["x faro.png"]', 'trascinate, le foto vanno nelle caselle e lasciano il lato', JSON.stringify(f));
controlla(await pagina.textContent('#posti .posto:has(.nome-posto:text-is("Copertina")) .conta-posto') === 'pieno'
  && await pagina.textContent('#posti .posto:has(.nome-posto:text-is("Galleria")) .conta-posto') === '2 di 3', 'Copertina è piena, a Galleria ne manca una');
controlla(await pagina.locator(`${casella('Galleria', 2)}`).evaluate((c) => !c.classList.contains('piena') && getComputedStyle(c).borderStyle === 'dashed'), 'la casella vuota resta disegnata a matita');
await pagina.waitForFunction(() => document.querySelectorAll('#posti .provina img').length === 3);
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-foglio.png') });

await pagina.dragAndDrop(nelPosto('b bosco.png'), casella('Copertina', 0));
f = await foglio();
controlla(JSON.stringify(f.posti) === JSON.stringify({ Copertina: ['b bosco.png'], Galleria: ['a mare.png', 'c sole.png', ''] }), 'una foto portata in una casella piena si scambia con quella che c\'era', JSON.stringify(f.posti));
controlla((await nota()).includes('b bosco.png è al posto Copertina. a mare.png si è spostata al suo posto.'), 'la nota dice lo scambio', await nota());
await pagina.dragAndDrop(nelPosto('c sole.png'), '#lato-foglio');
f = await foglio();
controlla(JSON.stringify(f.posti.Galleria) === '["a mare.png","",""]' && f.lato.includes('c sole.png'), 'trascinata a lato, la foto torna ad aspettare', JSON.stringify(f));
await pagina.dragAndDrop(aLato('x faro.png'), casella('Copertina', 0));
f = await foglio();
controlla(JSON.stringify(f.posti.Copertina) === '["x faro.png"]' && JSON.stringify(f.lato) === '["b bosco.png","c sole.png"]', 'una foto dal lato in una casella piena: quella che c\'era torna a lato', JSON.stringify(f));
controlla((await pagina.textContent('#nota-attesa')) === '', 'con dei posti e delle foto a lato, nessuna frase in più');

// ---------- 5. Cambiare un posto ----------
await pagina.dragAndDrop(aLato('c sole.png'), casella('Galleria', 2));
await pagina.click('#posti .nome-posto:text-is("Galleria")');
controlla(await pagina.inputValue('#posto-nome') === 'Galleria' && await pagina.inputValue('#posto-caselle') === '3' && await pagina.locator('#cmd-togli-posto').isVisible(), 'un clic sul nome del posto apre la sua scheda');
await pagina.fill('#posto-nome', 'Galleria mare');
await pagina.fill('#posto-caselle', '2');
await pagina.click('#modulo-posto button[value="fatto"]');
await pagina.waitForFunction(() => !document.getElementById('scheda-posto').open);
f = await foglio();
controlla(JSON.stringify(f.posti) === JSON.stringify({ Copertina: ['x faro.png'], 'Galleria mare': ['a mare.png', ''] }) && f.lato.includes('c sole.png'), 'con meno caselle, la foto in più torna a lato', JSON.stringify(f));
controlla((await nota()).includes('Una foto torna ad aspettare a lato'), 'e la nota lo dice', await nota());

// ---------- 6. Dopo aver ricaricato la pagina ----------
await ricarica();
await pagina.waitForFunction(() => document.querySelector('#fogli .disponi'));
controlla(await pagina.locator('#disponi-zona').isHidden(), 'ricaricata la pagina, il tavolo riparte dal muro');
await pagina.click('#fogli .disponi');
await pagina.waitForFunction(() => document.querySelectorAll('#disponi-zona .provina img').length === 4);
f = await foglio();
controlla(JSON.stringify(f) === JSON.stringify({ posti: { Copertina: ['x faro.png'], 'Galleria mare': ['a mare.png', ''] }, lato: ['b bosco.png', 'c sole.png'] }), 'i posti e le foto sono dove erano', JSON.stringify(f));
controlla(await pagina.textContent('#cmd-chiudi-disponi') === '← torna al tavolo', 'senza cartella aperta, il nastro riporta al tavolo');
await pagina.keyboard.press('Escape');
controlla(await pagina.locator('#disponi-zona').isHidden() && await pagina.locator('#invito-zona').isVisible(), 'il tasto Esc richiude il foglio e il tavolo torna com\'era');

// ---------- 7. Una foto esce dal progetto ----------
await apriCartella('Foto');
await pagina.keyboard.press('p'); // a mare esce dal progetto
await pagina.click('#fogli .disponi');
await pagina.waitForFunction(() => !document.getElementById('disponi-zona').hidden);
f = await foglio();
controlla(JSON.stringify(f.posti['Galleria mare']) === '["",""]' && !f.lato.includes('a mare.png'), 'una foto tolta dal progetto lascia vuota la sua casella', JSON.stringify(f));
controlla(await pagina.textContent('#cmd-chiudi-disponi') === '← torna al provino', 'con una cartella aperta, il nastro riporta al provino');
await pagina.keyboard.press('1');
await pagina.keyboard.press('p');
controlla(JSON.stringify(await foglio()) === JSON.stringify(f), 'mentre si dispone, i tasti P e 1 non toccano niente');
await pagina.click('#cmd-chiudi-disponi');
controlla(await pagina.locator('#provino-zona').isVisible() && await pagina.locator('#cmd-oscura').isVisible() && await pagina.locator('.miniatura[data-nome="a mare.png"]').isVisible(), 'il provino torna, con la porta della camera oscura');

// ---------- 8. Una foto sparita ----------
await pagina.evaluate(async () => (await (await navigator.storage.getDirectory()).getDirectoryHandle('Altre')).removeEntry('x faro.png'));
await ricarica();
await pagina.waitForFunction(() => document.querySelector('#fogli .disponi'));
await pagina.click('#fogli .disponi');
await pagina.waitForFunction(() => document.querySelector('#posti .provina[title="x faro.png"] .vuota')?.textContent);
controlla(await pagina.textContent('#posti .provina[title="x faro.png"] .vuota') === 'Non c\'è più', 'una foto sparita fuori da Menabò resta nel suo posto e dice «Non c\'è più»');

// ---------- 9. Togliere un posto, chiudere il progetto ----------
await pagina.click('#posti .nome-posto:text-is("Copertina")');
await pagina.click('#cmd-togli-posto');
await pagina.waitForFunction(() => !document.getElementById('scheda-posto').open);
f = await foglio();
controlla(JSON.stringify(Object.keys(f.posti)) === '["Galleria mare"]' && f.lato[0] === 'x faro.png', 'tolto un posto, la sua foto torna a lato', JSON.stringify(f));
controlla((await nota()).includes('La sua foto aspetta a lato'), 'e la nota lo dice', await nota());
if (cartellaFoto) {
  await pagina.dragAndDrop(aLato('b bosco.png'), casella('Galleria mare', 0));
  await pagina.click('#cmd-nuovo-posto');
  await pagina.fill('#posto-nome', 'Apertura');
  await pagina.fill('#posto-caselle', '1');
  await pagina.screenshot({ path: join(cartellaFoto, '2-nuovo-posto.png') });
  await pagina.click('#modulo-posto button[value="fatto"]');
}
await pagina.click('#fogli .foglio');
controlla(await pagina.locator('#disponi-zona').isHidden() && await pagina.locator('#fogli .disponi').count() === 0, 'rimesso il progetto sul muro, il foglio grande si chiude');
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 1);
controlla(JSON.stringify(await impronte()) === JSON.stringify(Object.fromEntries(Object.entries(originali).filter(([k]) => k !== 'Altre/x faro.png'))), 'nessuna foto è cambiata, byte per byte');
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await contesto.close();

// ---------- 10. Il modo ridotto ----------
({ contesto, pagina } = await nuovoContesto(true));
const base = mkdtempSync(join(tmpdir(), 'menabo-posti-'));
const disco = join(base, 'Disegni');
mkdirSync(disco);
const png = await pagina.evaluate(async () => {
  const t = document.createElement('canvas'); t.width = 60; t.height = 40;
  t.getContext('2d').fillRect(0, 0, 60, 40);
  return [...new Uint8Array(await (await new Promise((ok) => t.toBlob(ok, 'image/png'))).arrayBuffer())];
});
writeFileSync(join(disco, 'uno.png'), Buffer.from(png));
const scegli = async () => {
  const [finestra] = await Promise.all([pagina.waitForEvent('filechooser'), pagina.click('#cmd-apri-grande')]);
  await finestra.setFiles(disco);
  await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
};
await pagina.click('#cmd-nuovo-progetto');
await pagina.fill('#progetto-nome', 'Fumetto');
await pagina.click('#modulo-progetto button[value="fatto"]');
await scegli();
await pagina.keyboard.press('p');
await pagina.click('#fogli .disponi');
await nuovoPosto('Tavola 1', 2);
await pagina.dragAndDrop(aLato('uno.png'), casella('Tavola 1', 0));
controlla(JSON.stringify((await foglio()).posti) === JSON.stringify({ 'Tavola 1': ['uno.png', ''] }), 'nel modo ridotto i posti funzionano');
await ricarica();
await pagina.waitForFunction(() => document.querySelector('#fogli .disponi'));
await pagina.click('#fogli .disponi');
controlla(JSON.stringify(await foglio()) === JSON.stringify({ posti: { 'Tavola 1': ['', ''] }, lato: [] }), 'ricaricata la pagina il posto resta, ma vuoto (come previsto su Safari)', JSON.stringify(await foglio()));
await contesto.close();

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
