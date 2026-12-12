// Prova della tappa 11: i progetti e le cartelle recenti.
//   node strumenti/prova-progetti.mjs [cartella-per-le-foto]
// Le cartelle sono nello spazio privato del browser (OPFS), con immagini generate.
// Si provano: creare, aprire, cambiare e togliere i progetti; mettere le foto con il tasto P
// e trascinandole sul foglio; la puntina; il progetto aperto in camera oscura; tutto ricordato
// dopo aver ricaricato la pagina; il provino di un progetto da più cartelle, con una foto sparita;
// timbri e progetti insieme sulla stessa foto; le cartelle recenti; il modo ridotto.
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
  const scrivi = async (cartella, nome, colore) => {
    const t = document.createElement('canvas'); t.width = 120; t.height = 80;
    const g = t.getContext('2d'); g.fillStyle = colore; g.fillRect(0, 0, 120, 80);
    const w = await (await cartella.getFileHandle(nome, { create: true })).createWritable();
    await w.write(await new Promise((ok) => t.toBlob(ok, 'image/png'))); await w.close();
  };
  const foto = await radice.getDirectoryHandle('Foto', { create: true });
  await scrivi(foto, 'a mare.png', 'rgb(40,90,200)');
  await scrivi(foto, 'b bosco.png', 'rgb(40,150,60)');
  await scrivi(foto, 'c sole.png', 'rgb(230,190,40)');
  const altre = await radice.getDirectoryHandle('Altre', { create: true });
  await scrivi(altre, 'x faro.png', 'rgb(200,50,40)');
  await scrivi(altre, 'y vaso.png', 'rgb(120,60,150)');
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
    r.onsuccess = () => { const tx = r.result.transaction(['segni', 'progetti', 'cartelle'], 'readonly'); tx.objectStore('segni').getAll(); tx.oncomplete = () => { r.result.close(); ok(); }; };
    r.onerror = () => ok();
  }));
  await pagina.reload();
};
const sulMuro = () => pagina.evaluate(() => [...document.querySelectorAll('#fogli .foglio')].map((b) => ({
  nome: b.querySelector('.nome-foglio').textContent, aperto: b.getAttribute('aria-pressed') === 'true', conta: b.querySelector('.conta-foglio').textContent,
})));
const puntine = () => pagina.evaluate(() => [...document.querySelectorAll('.miniatura')].sort((a, b) => a.dataset.indice - b.dataset.indice).filter((m) => m.querySelector('.puntina')).map((m) => m.dataset.nome));
const scelta = () => pagina.evaluate(() => document.querySelector('.miniatura[aria-selected="true"]')?.dataset.nome);
const nota = () => pagina.textContent('#nota-muro');
const foglio = (nome) => `#fogli .foglio:has(.nome-foglio:text-is("${nome}"))`;
async function creaProgetto(nome) {
  await pagina.click('#cmd-nuovo-progetto');
  await pagina.fill('#progetto-nome', nome);
  await pagina.click('#modulo-progetto button[value="fatto"]');
  await pagina.waitForFunction(() => !document.getElementById('scheda-progetto').open || !document.getElementById('progetto-errore').hidden);
}
async function apriCartella(nome) {
  await pagina.evaluate((c) => { window.__prossima = c; }, nome);
  await pagina.click(await pagina.locator('#cmd-apri-grande').isVisible() ? '#cmd-apri-grande' : '#cmd-apri');
  await pagina.waitForFunction((c) => document.getElementById('nota-provino').textContent.includes(`Dalla cartella ${c}`) && document.querySelector('.miniatura[aria-selected="true"]'), nome);
}
const fuocoSulProvino = () => pagina.focus('.miniatura[aria-selected="true"]');
const originali = await impronte();

// ---------- 1. Il muro e il primo progetto ----------
controlla(await pagina.locator('#muro').isVisible() && (await nota()).includes('Un foglio per ogni progetto'), 'sul tavolo c\'è il muro, che invita a creare un progetto');
await pagina.click('#cmd-nuovo-progetto');
controlla(await pagina.evaluate(() => document.activeElement.id) === 'progetto-nome', '«Nuovo progetto» apre la scheda, pronta per il nome');
await pagina.click('#modulo-progetto button[value="fatto"]');
controlla((await pagina.textContent('#progetto-errore')).includes('Scrivi un nome'), 'senza nome la scheda lo chiede');
await pagina.fill('#progetto-nome', 'Episodio 12');
await pagina.click('#modulo-progetto button[value="fatto"]');
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 1);
let muro = await sulMuro();
controlla(muro[0].nome === 'Episodio 12' && muro[0].aperto && muro[0].conta === 'vuoto', 'il foglio nuovo è sul muro, già aperto, e vuoto', JSON.stringify(muro));
controlla((await nota()).includes('Premi P su una foto'), 'una frase spiega come mettere le foto nel progetto');
await creaProgetto('episodio 12');
controlla((await pagina.textContent('#progetto-errore')).includes('C\'è già un progetto con questo nome'), 'due progetti con lo stesso nome non si possono avere');
await pagina.click('#modulo-progetto button[value="lascia"]');

// ---------- 2. Mettere le foto: il tasto P e il trascinamento ----------
await apriCartella('Foto');
await pagina.keyboard.press('p');
controlla(JSON.stringify(await puntine()) === '["a mare.png"]', 'il tasto P mette la foto scelta nel progetto aperto: compare la puntina');
controlla((await sulMuro())[0].conta === 'una foto', 'il foglio conta le sue foto');
controlla(await pagina.evaluate(() => document.querySelector('.miniatura[data-nome="a mare.png"]').getAttribute('aria-label')) === 'a mare.png, nel progetto Episodio 12', 'chi usa un lettore di schermo sente che la foto è nel progetto');
await pagina.keyboard.press('p');
controlla((await puntine()).length === 0 && (await nota()).includes('è uscita dal progetto'), 'il tasto P di nuovo la toglie');
await pagina.keyboard.press('p');
await pagina.dragAndDrop('.miniatura[data-nome="b bosco.png"]', foglio('Episodio 12'));
controlla(JSON.stringify(await puntine()) === '["a mare.png","b bosco.png"]', 'trascinando un fotogramma sul foglio, la foto entra nel progetto', JSON.stringify(await puntine()));
await pagina.dragAndDrop('.miniatura[data-nome="b bosco.png"]', foglio('Episodio 12'));
controlla((await nota()).includes('è già nel progetto') && (await sulMuro())[0].conta === '2 foto', 'trascinandola di nuovo, resta dentro una volta sola');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-muro.png') });

// Un secondo progetto, e il passaggio da uno all'altro
await creaProgetto('Articolo mare');
muro = await sulMuro();
controlla(!muro[0].aperto && muro[1].aperto && (await puntine()).length === 0, 'creato un altro progetto, è lui quello aperto: le puntine mostrano solo le sue foto');
await pagina.click(foglio('Episodio 12'));
controlla((await sulMuro())[0].aperto && JSON.stringify(await puntine()) === '["a mare.png","b bosco.png"]', 'un clic su un foglio lo apre, e le puntine tornano');
await pagina.waitForTimeout(600); // perché il clic dopo non diventi un doppio clic
await pagina.click(foglio('Episodio 12'));
controlla(!(await sulMuro()).some((f) => f.aperto) && (await puntine()).length === 0, 'un altro clic lo rimette sul muro');
await fuocoSulProvino();
await pagina.keyboard.press('p');
controlla((await nota()).includes('Apri prima un progetto'), 'senza progetto aperto, il tasto P dice cosa fare');
await pagina.waitForTimeout(600);
await pagina.click(foglio('Episodio 12'));

// ---------- 3. In camera oscura ----------
await fuocoSulProvino();
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'a mare.png' && document.getElementById('foto').complete);
const inProgetto = () => pagina.evaluate(() => document.querySelector('#segni-foto .in-progetto')?.textContent || '');
controlla(await inProgetto() === 'nel progetto Episodio 12', 'in camera oscura si legge che la foto è nel progetto aperto');
await pagina.keyboard.press('ArrowRight');
await pagina.keyboard.press('ArrowRight');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'c sole.png');
controlla(await inProgetto() === '', 'una foto fuori dal progetto non lo dice');
await pagina.keyboard.press('p');
controlla(await inProgetto() === 'nel progetto Episodio 12', 'in camera oscura il tasto P mette la foto nel progetto');
await pagina.keyboard.press('1'); // nessun timbro: non succede niente
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('visore').hidden);
controlla(JSON.stringify(await puntine()) === '["a mare.png","b bosco.png","c sole.png"]', 'tornati al tavolo, le puntine ci sono tutte');

// ---------- 4. Un timbro e un progetto sulla stessa foto ----------
await pagina.evaluate(() => { window.__prossima = 'Cartella blog'; });
await pagina.click('#cmd-nuovo-timbro');
await pagina.fill('#timbro-nome', 'Blog');
await pagina.click('#cmd-timbro-cartella');
await pagina.waitForFunction(() => document.getElementById('timbro-cartella').textContent.includes('Cartella blog'));
await pagina.click('#modulo-timbro button[value="fatto"]');
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 1);
await pagina.click('.miniatura[data-nome="c sole.png"]');
await pagina.keyboard.press('1');
await pagina.keyboard.press('p'); // fuori dal progetto, ma il timbro resta
controlla(JSON.stringify(await puntine()) === '["a mare.png","b bosco.png"]' && await pagina.locator('.miniatura[data-nome="c sole.png"] .segni .impronta').count() === 1, 'togliendo una foto dal progetto il suo timbro resta');
await pagina.keyboard.press('p');

// Una foto di un'altra cartella
await apriCartella('Altre');
await pagina.keyboard.press('p');

// ---------- 5. Dopo aver ricaricato la pagina ----------
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 2);
muro = await sulMuro();
controlla(muro[0].aperto && muro[0].conta === '4 foto' && muro[1].conta === 'vuoto', 'ricaricata la pagina, i progetti sono sul muro, Episodio 12 ancora aperto', JSON.stringify(muro));
const recenti = await pagina.evaluate(() => [...document.querySelectorAll('#elenco-recenti .recente')].map((b) => b.textContent));
controlla(JSON.stringify(recenti) === '["Altre","Foto"]', 'sul tavolo vuoto ci sono le cartelle recenti, l\'ultima per prima', JSON.stringify(recenti));
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-recenti.png') });
await pagina.click('#elenco-recenti button:text-is("Foto")');
await pagina.waitForFunction(() => /Dalla cartella/.test(document.getElementById('nota-provino').textContent) && document.querySelector('.miniatura .puntina'));
controlla(JSON.stringify(await puntine()) === '["a mare.png","b bosco.png","c sole.png"]', 'un clic su una cartella recente la riapre, con le puntine al loro posto');
controlla(await pagina.locator('.miniatura[data-nome="c sole.png"] .segni .impronta').count() === 1, 'e il timbro c\'è ancora');

// ---------- 6. Aprire un progetto: il doppio clic ----------
await pagina.dblclick(foglio('Episodio 12'));
await pagina.waitForFunction(() => /Il progetto/.test(document.getElementById('nota-provino').textContent));
let nomi = await pagina.evaluate(() => [...document.querySelectorAll('.miniatura')].sort((a, b) => a.dataset.indice - b.dataset.indice).map((m) => m.dataset.nome));
controlla(JSON.stringify(nomi) === '["x faro.png","a mare.png","b bosco.png","c sole.png"]', 'un doppio clic sul foglio mostra tutte le foto del progetto, da tutte e due le cartelle', JSON.stringify(nomi));
const testoNota = await pagina.textContent('#nota-provino');
controlla(testoNota.includes('Il progetto Episodio 12, 4 foto da 2 cartelle') && testoNota.includes('torna alla cartella Foto'), 'la nota dice il progetto, quante foto, e come tornare alla cartella', testoNota);
controlla((await sulMuro())[0].aperto && (await nota()) === '', 'il doppio clic lascia il progetto aperto, senza dire che è tornato sul muro', await nota());
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura img').length === 4);
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '3-provino-progetto.png') });

// Una foto sparita fuori da Menabò
await pagina.evaluate(async () => (await (await navigator.storage.getDirectory()).getDirectoryHandle('Altre')).removeEntry('x faro.png'));
await pagina.waitForTimeout(600);
await pagina.dblclick(foglio('Episodio 12'));
await pagina.waitForFunction(() => document.querySelector('.miniatura[data-nome="x faro.png"] .vuota')?.textContent);
controlla(await pagina.textContent('.miniatura[data-nome="x faro.png"] .vuota') === 'Non c\'è più', 'la foto sparita dice «Non c\'è più»');
await pagina.click('.miniatura[data-nome="x faro.png"]');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => !document.getElementById('cartolina').hidden);
controlla(await pagina.textContent('#cmd-togli-segno') === 'Togli dal progetto Episodio 12', 'in camera oscura si può toglierla dal progetto');
await pagina.click('#cmd-togli-segno');
await pagina.keyboard.press('Escape');
controlla((await sulMuro())[0].conta === '3 foto', 'tolta, il progetto ha 3 foto');
await pagina.click('.torna-cartella');
await pagina.waitForFunction(() => /Dalla cartella Foto/.test(document.getElementById('nota-provino').textContent));
controlla(true, 'il nastro riporta alla cartella Foto');

// ---------- 7. Cambiare nome e togliere un progetto ----------
await pagina.click(foglio('Episodio 12'), { modifiers: ['Alt'] });
controlla(await pagina.inputValue('#progetto-nome') === 'Episodio 12' && await pagina.locator('#cmd-togli-progetto').isVisible(), '⌥ e clic su un foglio aprono la scheda del progetto');
await pagina.fill('#progetto-nome', 'Episodio 13');
await pagina.click('#modulo-progetto button[value="fatto"]');
await pagina.waitForFunction(() => !document.getElementById('scheda-progetto').open);
controlla((await sulMuro())[0].nome === 'Episodio 13' && (await sulMuro())[0].aperto, 'il progetto cambia nome e resta aperto');
await pagina.click(foglio('Episodio 13'), { modifiers: ['Alt'] });
await pagina.click('#cmd-togli-progetto');
controlla((await pagina.textContent('#togli-progetto-testo')).includes('Dentro ci sono 3 foto. Il foglio sparisce dal muro; le foto e le copie restano dove sono.'), 'togliere un progetto chiede conferma e dice quante foto ha', await pagina.textContent('#togli-progetto-testo'));
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '4-togli-progetto.png') });
await pagina.click('#conferma-togli-progetto button[value="tieni"]');
controlla((await sulMuro()).length === 2, '«Tieni il progetto» lo lascia');
await pagina.click('#cmd-togli-progetto');
await pagina.click('#conferma-togli-progetto button[value="togli"]');
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 1);
controlla((await puntine()).length === 0 && await pagina.locator('.miniatura[data-nome="c sole.png"] .segni .impronta').count() === 1, 'tolto il progetto, spariscono le puntine ma non i timbri');
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 1);
controlla((await sulMuro())[0].nome === 'Articolo mare' && !(await sulMuro())[0].aperto, 'ricaricata la pagina, resta solo Articolo mare, chiuso');
controlla(JSON.stringify(await impronte()) === JSON.stringify(Object.fromEntries(Object.entries(originali).filter(([k]) => k !== 'Altre/x faro.png'))), 'nessuna foto è cambiata, byte per byte');
// Una cartella recente che non c'è più
await pagina.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('Altre', { recursive: true }));
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#elenco-recenti .recente').length === 2);
await pagina.click('#elenco-recenti button:text-is("Altre")');
await pagina.waitForFunction(() => /Non riesco a leggere la cartella Altre/.test(document.body.textContent));
controlla(await pagina.locator('.miniatura').count() === 0, 'una cartella recente sparita dice che non si riesce a leggerla, e il tavolo resta vuoto');
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await contesto.close();

// ---------- 8. Il modo ridotto ----------
({ contesto, pagina } = await nuovoContesto(true));
const base = mkdtempSync(join(tmpdir(), 'menabo-progetti-'));
const disco = join(base, 'Disegni');
mkdirSync(disco);
const png = await pagina.evaluate(async () => {
  const t = document.createElement('canvas'); t.width = 60; t.height = 40;
  t.getContext('2d').fillRect(0, 0, 60, 40);
  return [...new Uint8Array(await (await new Promise((ok) => t.toBlob(ok, 'image/png'))).arrayBuffer())];
});
writeFileSync(join(disco, 'uno.png'), Buffer.from(png));
writeFileSync(join(disco, 'due.png'), Buffer.from(png));
const scegli = async () => {
  const [finestra] = await Promise.all([pagina.waitForEvent('filechooser'), pagina.click('#cmd-apri-grande')]);
  await finestra.setFiles(disco);
  await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
};
await creaProgetto('Fumetto');
await scegli();
await pagina.keyboard.press('p');
controlla(JSON.stringify(await puntine()) === '["due.png"]', 'nel modo ridotto il tasto P funziona');
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 1);
controlla(await pagina.locator('#recenti').isHidden(), 'nel modo ridotto non ci sono cartelle recenti');
await scegli();
controlla((await puntine()).length === 0, 'ricaricata la pagina il progetto resta, ma le foto no (come previsto su Safari)');
await contesto.close();

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
