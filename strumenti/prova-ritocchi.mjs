// Prova della tappa 13: i ritocchi.
//   node strumenti/prova-ritocchi.mjs [cartella-per-le-foto]
// Si provano: dimenticare le cartelle recenti, una e tutte (D28); «Esci» e «Rientra» (D29);
// «Cambia» sul foglio aperto, la × sui segni dei timbri e «Togli» nell'elenco dei timbri (D30);
// spostare una foto da un progetto all'altro trascinandola dal foglio grande (D31).
// Tutto anche dopo aver ricaricato la pagina. I file delle foto non devono cambiare mai.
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

const { server, url } = await servi();
const browser = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } });
const errori = [];
const usciti = [];
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1 });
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
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
pagina.on('requestfailed', (r) => errori.push(`non caricata: ${r.url().slice(0, 40)}`));
await pagina.goto(url);

await pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const scrivi = async (cartella, nome, colore) => {
    const t = document.createElement('canvas'); t.width = 120; t.height = 80;
    const g = t.getContext('2d'); g.fillStyle = colore; g.fillRect(0, 0, 120, 80);
    const f = await (await cartella.getFileHandle(nome, { create: true })).createWritable();
    await f.write(await new Promise((ok) => t.toBlob(ok, 'image/png'))); await f.close();
  };
  for (const [cartella, foto] of [['Foto', [['a mare.png', 'rgb(40,90,200)'], ['b bosco.png', 'rgb(40,150,60)']]], ['Altre', [['x faro.png', 'rgb(200,50,40)']]], ['Terze', [['t uno.png', 'rgb(90,90,90)']]]]) {
    const d = await radice.getDirectoryHandle(cartella, { create: true });
    for (const [n, c] of foto) await scrivi(d, n, c);
  }
});

// ---------- Strumenti ----------
const impronte = () => pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const out = {};
  for (const c of ['Foto', 'Altre', 'Terze']) {
    const d = await radice.getDirectoryHandle(c);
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
    r.onsuccess = () => { const tx = r.result.transaction(['segni', 'progetti', 'cartelle', 'timbri'], 'readonly'); tx.objectStore('cartelle').getAll(); tx.oncomplete = () => { r.result.close(); ok(); }; };
    r.onerror = () => ok();
  }));
  await pagina.reload();
  await pagina.waitForFunction(() => document.getElementById('cmd-nuovo-progetto'));
  await pagina.waitForTimeout(300);
};
async function apriCartella(nome) {
  await pagina.evaluate((c) => { window.__prossima = c; }, nome);
  await pagina.click(await pagina.locator('#cmd-apri-grande').isVisible() ? '#cmd-apri-grande' : '#cmd-apri');
  await pagina.waitForFunction((c) => document.getElementById('nota-provino').textContent.includes(`Dalla cartella ${c}`) && document.querySelector('.miniatura[aria-selected="true"]'), nome);
}
async function nuovoProgetto(nome) {
  await pagina.click('#cmd-nuovo-progetto');
  await pagina.fill('#progetto-nome', nome);
  await pagina.click('#modulo-progetto button[value="fatto"]');
  await pagina.waitForFunction(() => !document.getElementById('scheda-progetto').open);
}
async function nuovoTimbro(nome) {
  await pagina.evaluate(() => { window.__prossima = 'Copie'; });
  await pagina.click('#cmd-nuovo-timbro');
  await pagina.fill('#timbro-nome', nome);
  await pagina.click('#cmd-timbro-cartella');
  await pagina.waitForFunction(() => document.getElementById('timbro-cartella').textContent.includes('Copie'));
  await pagina.click('#modulo-timbro button[value="fatto"]');
  await pagina.waitForFunction(() => !document.getElementById('scheda-timbro').open);
}
const recenti = () => pagina.evaluate(() => [...document.querySelectorAll('#elenco-recenti .recente')].map((b) => b.textContent));
const segniSu = (nome) => pagina.evaluate((n) => [...document.querySelectorAll(`.miniatura[data-nome="${n}"] .segni .impronta`)].map((i) => i.textContent), nome);
const sulMuro = () => pagina.evaluate(() => [...document.querySelectorAll('#fogli .foglio')].map((b) => `${b.querySelector('.nome-foglio').textContent}: ${b.querySelector('.conta-foglio').textContent}`));
const originali = await impronte();

// ---------- 1. Dimenticare le cartelle recenti (D28) ----------
await apriCartella('Terze');
await apriCartella('Altre');
await apriCartella('Foto');
await nuovoProgetto('Episodio 12');
await pagina.click('.miniatura[data-nome="a mare.png"]');
await pagina.keyboard.press('p'); // una foto di Foto è nel progetto: la cartella serve ancora
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#elenco-recenti .recente').length === 3);
controlla(JSON.stringify(await recenti()) === '["Foto","Altre","Terze"]', 'sul tavolo vuoto ci sono tre cartelle recenti', JSON.stringify(await recenti()));
controlla(await pagina.locator('#elenco-recenti .dimentica').count() === 3 && await pagina.locator('#cmd-dimentica-recenti').isVisible(), 'ognuna ha la sua ×, e c\'è «Dimentica tutte»');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-recenti.png') });
await pagina.click('#elenco-recenti li:has(.recente:text-is("Altre")) .dimentica');
controlla(JSON.stringify(await recenti()) === '["Foto","Terze"]', 'la × dimentica solo quella cartella');
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#elenco-recenti .recente').length === 2);
controlla(JSON.stringify(await recenti()) === '["Foto","Terze"]', 'dopo aver ricaricato la pagina, resta dimenticata');
await pagina.click('#cmd-dimentica-recenti');
controlla(await pagina.locator('#recenti').isHidden(), '«Dimentica tutte» svuota l\'elenco, che sparisce');
const cartelleRimaste = await pagina.evaluate(() => new Promise((ok) => {
  const r = indexedDB.open('menabo');
  r.onsuccess = () => { const q = r.result.transaction('cartelle').objectStore('cartelle').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.map((c) => `${c.nome}:${c.aperta}`)); }; };
}));
controlla(JSON.stringify(cartelleRimaste) === '["Foto:0"]', 'Menabò tiene solo la cartella che serve al progetto, senza ricordo; le altre le dimentica del tutto', JSON.stringify(cartelleRimaste));
await pagina.dblclick('#fogli .foglio');
await pagina.waitForFunction(() => /Il progetto/.test(document.getElementById('nota-provino').textContent) && document.querySelector('.miniatura img'));
controlla(await pagina.locator('.miniatura[data-nome="a mare.png"] img').count() === 1, 'il progetto ritrova ancora la sua foto');
await ricarica();
controlla(await pagina.locator('#recenti').isHidden(), 'dopo aver ricaricato la pagina, l\'elenco resta vuoto');

// ---------- 2. «Cambia» sul foglio aperto (D30) ----------
controlla(await pagina.locator('#fogli .foglio[aria-pressed="true"]').count() === 1, 'dopo aver ricaricato la pagina, il progetto è ancora aperto');
controlla(await pagina.locator('#fogli .cambia-foglio').isVisible(), 'sul foglio aperto c\'è «Cambia», accanto a «Disponi»');
await pagina.click('#fogli .cambia-foglio');
controlla(await pagina.locator('#scheda-progetto').isVisible() && await pagina.inputValue('#progetto-nome') === 'Episodio 12' && await pagina.locator('#cmd-togli-progetto').isVisible(), '«Cambia» apre la scheda del progetto, con «Togli il progetto»');
await pagina.click('#modulo-progetto button[value="lascia"]');
controlla((await sulMuro())[0] === 'Episodio 12: una foto' && await pagina.locator('#fogli .foglio[aria-pressed="true"]').count() === 1, '«Cambia» non chiude il foglio aperto');

// ---------- 3. Spostare una foto da un progetto all'altro (D31) ----------
await nuovoProgetto('Articolo');
await apriCartella('Foto');
await pagina.click('.miniatura[data-nome="b bosco.png"]');
await pagina.keyboard.press('p');
await pagina.click('#fogli .foglio:has(.nome-foglio:text-is("Episodio 12"))');
await pagina.click('.miniatura[data-nome="b bosco.png"]');
await pagina.keyboard.press('p');
await pagina.click('#fogli .disponi');
await pagina.waitForFunction(() => document.querySelectorAll('#in-attesa .provina img').length === 2);
await pagina.click('#cmd-nuovo-posto');
await pagina.fill('#posto-nome', 'Copertina');
await pagina.click('#modulo-posto button[value="fatto"]');
await pagina.dragAndDrop('#in-attesa .provina[title="a mare.png"]', '#posti .casella');
await pagina.dragAndDrop('#posti .provina[title="a mare.png"]', '#fogli .foglio:has(.nome-foglio:text-is("Articolo"))');
controlla(JSON.stringify(await sulMuro()) === '["Episodio 12: una foto","Articolo: 2 foto"]', 'trascinata dal foglio grande su un altro foglio, la foto cambia progetto', JSON.stringify(await sulMuro()));
controlla(await pagina.locator('#posti .provina').count() === 0 && await pagina.locator('#posti .casella').count() === 1, 'ed esce anche dal suo posto, che resta vuoto');
controlla((await pagina.textContent('#nota-disponi')).includes('a mare.png è passata dal progetto Episodio 12 al progetto Articolo.'), 'la nota lo dice', await pagina.textContent('#nota-disponi'));
await pagina.dragAndDrop('#in-attesa .provina[title="b bosco.png"]', '#fogli .foglio:has(.nome-foglio:text-is("Articolo"))');
controlla(JSON.stringify(await sulMuro()) === '["Episodio 12: vuoto","Articolo: 2 foto"]' && (await pagina.textContent('#nota-disponi')).includes('era già nel progetto Articolo'), 'se la foto era già nell\'altro progetto, esce solo da questo', JSON.stringify(await sulMuro()));
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 2);
controlla(JSON.stringify(await sulMuro()) === '["Episodio 12: vuoto","Articolo: 2 foto"]', 'dopo aver ricaricato la pagina, le foto sono nel progetto giusto');

// ---------- 4. La × sui segni e «Togli» nell'elenco dei timbri (D30) ----------
await nuovoTimbro('Blog');
await nuovoTimbro('Podcast');
await apriCartella('Foto');
await pagina.click('.miniatura[data-nome="a mare.png"]');
await pagina.keyboard.press('1');
await pagina.keyboard.press('2');
await pagina.click('.miniatura[data-nome="b bosco.png"]');
await pagina.keyboard.press('1');
controlla(JSON.stringify(await segniSu('a mare.png')) === '["Blog","Podcast"]', 'la foto ha due timbri');
const x = pagina.locator('.miniatura[data-nome="a mare.png"] .togli-impronta[title="Togli il timbro Blog"]');
await pagina.mouse.move(2, 790); // il mouse lontano dalle foto
await pagina.waitForTimeout(250);
controlla(await x.evaluate((el) => getComputedStyle(el).opacity) === '0', 'la × non si vede finché il mouse non passa sulla foto');
await pagina.hover('.miniatura[data-nome="a mare.png"]');
await pagina.waitForTimeout(250);
controlla(await x.evaluate((el) => getComputedStyle(el).opacity) === '1', 'passando con il mouse sulla foto, la × compare');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-togli-segno.png') });
await x.click();
controlla(JSON.stringify(await segniSu('a mare.png')) === '["Podcast"]' && await pagina.evaluate(() => document.querySelector('.miniatura[aria-selected="true"]').dataset.nome) === 'a mare.png', 'un clic sulla × toglie quel timbro, e la foto diventa quella scelta');
controlla(await pagina.locator('#visore').isHidden(), 'la × non porta in camera oscura');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => !document.getElementById('visore').hidden && document.querySelector('#segni-foto .impronta'));
await pagina.hover('#segni-foto .segno');
await pagina.click('#segni-foto .togli-impronta');
controlla(await pagina.locator('#segni-foto .impronta').count() === 0, 'in camera oscura la × toglie il timbro');
controlla(await pagina.evaluate(() => document.activeElement.id) === 'visore', 'e le frecce continuano a funzionare');
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('visore').hidden);
await ricarica();
await apriCartella('Foto');
controlla(JSON.stringify(await segniSu('a mare.png')) === '[]' && JSON.stringify(await segniSu('b bosco.png')) === '["Blog"]', 'dopo aver ricaricato la pagina, i timbri tolti restano tolti');

await pagina.click('#cmd-sistema-timbri');
controlla(await pagina.locator('#elenco-timbri li').count() === 2 && await pagina.locator('#elenco-timbri button:text-is("Togli")').count() === 2, 'in «Sistema i timbri» ogni timbro ha «Togli»');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '3-sistema-timbri.png') });
await pagina.click('#elenco-timbri li:has-text("Blog") button:text-is("Togli")');
controlla((await pagina.textContent('#togli-timbro-testo')).includes('Il segno sparisce da una foto.'), '«Togli» chiede conferma e dice quante foto hanno il timbro');
await pagina.click('#conferma-togli-timbro button[value="tieni"]');
controlla(await pagina.locator('#elenco-timbri li').count() === 2 && await pagina.locator('#scheda-timbri').isVisible(), '«Tieni il timbro» lo lascia, e l\'elenco resta aperto');
await pagina.click('#elenco-timbri li:has-text("Blog") button:text-is("Togli")');
await pagina.click('#conferma-togli-timbro button[value="togli"]');
await pagina.waitForFunction(() => document.querySelectorAll('#elenco-timbri li').length === 1);
controlla(await pagina.locator('#scheda-timbri').isVisible() && (await pagina.textContent('#elenco-timbri')).includes('Podcast'), 'tolto, sparisce dall\'elenco, che resta aperto');
controlla(JSON.stringify(await segniSu('b bosco.png')) === '[]' && await pagina.locator('#timbri .timbro').count() === 1, 'e sparisce dalle foto e dal portatimbri');
await pagina.click('#elenco-timbri li:has-text("Podcast") button:text-is("Togli")');
await pagina.click('#conferma-togli-timbro button[value="togli"]');
await pagina.waitForFunction(() => document.querySelector('#elenco-timbri .nessun-timbro'));
controlla(await pagina.textContent('#elenco-timbri') === 'Non ci sono timbri.', 'senza timbri, l\'elenco lo dice');
await pagina.keyboard.press('Escape');

// ---------- 5. «Esci» e «Rientra» (D29) ----------
await pagina.click('#fogli .foglio:has(.nome-foglio:text-is("Articolo"))');
await pagina.click('#fogli .disponi');
await pagina.waitForFunction(() => !document.getElementById('disponi-zona').hidden);
controlla(await pagina.locator('#cmd-esci').isVisible(), 'sul tavolo c\'è «Esci»');
await pagina.click('#cmd-esci');
controlla(await pagina.locator('#riposo').isVisible() && await pagina.locator('#tavolo').isHidden() && await pagina.locator('.comandi').isHidden(), '«Esci» mostra la pagina di riposo, senza tavolo e senza comandi');
controlla(await pagina.evaluate(() => document.activeElement.id) === 'cmd-rientra', 'il fuoco è su «Rientra»');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '4-riposo.png') });
await pagina.click('#cmd-rientra');
controlla(await pagina.locator('#riposo').isHidden() && await pagina.locator('#invito-zona').isVisible() && await pagina.locator('#provino-zona').isHidden() && await pagina.locator('#disponi-zona').isHidden(), '«Rientra» riporta al tavolo vuoto: la cartella e il foglio grande sono chiusi');
controlla(await pagina.locator('#fogli .foglio[aria-pressed="true"]').count() === 0 && JSON.stringify(await sulMuro()) === '["Episodio 12: vuoto","Articolo: 2 foto"]', 'nessun progetto è aperto, ma i progetti sono tutti lì');
controlla(JSON.stringify(await recenti()) === '["Foto"]' && await pagina.locator('#recenti').isVisible(), 'le cartelle recenti sono lì');
await ricarica();
controlla(await pagina.locator('#riposo').isHidden(), 'riaprendo la pagina si entra direttamente');

controlla(JSON.stringify(await impronte()) === JSON.stringify(originali), 'nessuna foto è cambiata, byte per byte');
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
