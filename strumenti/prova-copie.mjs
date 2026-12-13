// Prova della tappa 15: le copie (D34).
//   node strumenti/prova-copie.mjs [cartella-per-le-foto]
// Menabò ricorda ogni copia che salva. Si provano: il segno «fatta» sul provino e in camera oscura;
// annullare il salvataggio, che fa dimenticare la copia; le linguette «Da sistemare» e «Copie fatte»
// di un timbro; «Copie» sul portatimbri; una copia che non si timbra e non entra in un progetto;
// una copia cancellata fuori da Menabò; il permesso dimenticato. Le foto originali non cambiano mai.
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

// "Foto" con tre immagini di colore pieno; "Blog" per le copie del timbro
await pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const foto = await radice.getDirectoryHandle('Foto', { create: true });
  await radice.getDirectoryHandle('Blog', { create: true });
  for (const [nome, colore] of [['a mare.png', 'rgb(40,90,200)'], ['b bosco.png', 'rgb(40,150,60)'], ['c sole.png', 'rgb(230,190,40)']]) {
    const t = document.createElement('canvas'); t.width = 120; t.height = 80;
    const g = t.getContext('2d'); g.fillStyle = colore; g.fillRect(0, 0, 120, 80);
    const w = await (await foto.getFileHandle(nome, { create: true })).createWritable();
    await w.write(await new Promise((ok) => t.toBlob(ok, 'image/png'))); await w.close();
  }
});
const impronte = () => pagina.evaluate(async () => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Foto');
  const out = {};
  for await (const [nome, h] of d.entries()) {
    if (h.kind !== 'file') continue;
    const b = await (await h.getFile()).arrayBuffer();
    out[nome] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  return out;
});
const originali = await impronte();

// ---------- Strumenti ----------
const ricarica = async () => {
  await pagina.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open('menabo');
    r.onsuccess = () => { const tx = r.result.transaction(['segni', 'copie'], 'readonly'); tx.objectStore('copie').getAll(); tx.oncomplete = () => { r.result.close(); ok(); }; };
    r.onerror = () => ok();
  }));
  await pagina.reload();
};
async function apriFoto() {
  await pagina.evaluate(() => { window.__prossima = 'Foto'; });
  await pagina.click(await pagina.locator('#cmd-apri-grande').isVisible() ? '#cmd-apri-grande' : '#cmd-apri');
  await pagina.waitForFunction(() => document.getElementById('nota-provino').textContent.includes('Foto') && document.querySelector('.miniatura[aria-selected="true"]'));
}
const fatte = () => pagina.evaluate(() => [...document.querySelectorAll('.miniatura')].filter((m) => m.querySelector('.fatta')).map((m) => m.dataset.nome));
const sulProvino = () => pagina.evaluate(() => [...document.querySelectorAll('.miniatura')].sort((a, b) => a.dataset.indice - b.dataset.indice).map((m) => m.dataset.nome));
const linguette = () => pagina.evaluate(() => [...document.querySelectorAll('.linguetta')].map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '') + (b.disabled ? '(spenta)' : '')));
const vaiA = async (nome) => {
  await pagina.click(`.miniatura[data-nome="${nome}"]`);
  await pagina.waitForFunction((n) => document.querySelector('.miniatura[aria-selected="true"]')?.dataset.nome === n, nome);
};
// Dalla foto scelta sul provino: in camera oscura, sul banco, gira, salva nel destino dato, e torna al tavolo
async function salvaUnaCopia(destino) {
  await pagina.keyboard.press('Enter');
  await pagina.waitForFunction(() => document.getElementById('foto').complete && !document.getElementById('visore').hidden);
  await pagina.click('#cmd-sistema');
  await pagina.click('#cmd-ruota-destra');
  await pagina.click('#cmd-salva');
  await pagina.waitForFunction(() => /^Peserà/.test(document.getElementById('salva-peso').textContent));
  if (destino && await pagina.locator('#salva-destino').isVisible()) await pagina.click(`#salva-destino label:has-text("${destino}") span`);
  await pagina.click('#cmd-salva-copia');
  await pagina.waitForFunction(() => !document.getElementById('biglietto').hidden);
}
async function tornaAlTavolo() {
  if (await pagina.locator('#biglietto').isVisible()) await pagina.click('#cmd-chiudi-biglietto');
  if (await pagina.locator('#banco-lavoro').isVisible()) {
    await pagina.click('#cmd-guarda');
    // Dopo «Annulla il salvataggio» le modifiche non sono salvate: si lasciano
    await pagina.waitForFunction(() => document.getElementById('banco-lavoro').hidden || document.getElementById('conferma-lascia').open);
    if (await pagina.locator('#conferma-lascia').isVisible()) await pagina.click('#conferma-lascia button[value="lascia"]');
    await pagina.waitForFunction(() => document.getElementById('banco-lavoro').hidden);
  }
  await pagina.click('#cmd-tavolo');
  await pagina.waitForFunction(() => document.getElementById('visore').hidden);
}

// ---------- 1. Il timbro, e la prima copia ----------
await pagina.click('#cmd-nuovo-timbro');
await pagina.fill('#timbro-nome', 'Blog');
await pagina.evaluate(() => { window.__prossima = 'Blog'; });
await pagina.click('#cmd-timbro-cartella');
await pagina.waitForFunction(() => document.getElementById('timbro-cartella').textContent.includes('Blog'));
await pagina.click('#modulo-timbro button[value="fatto"]');
await pagina.waitForFunction(() => !document.getElementById('scheda-timbro').open);
controlla(await pagina.locator('#cmd-copie').isHidden(), 'senza copie, sul portatimbri non c\'è «Copie»');
await apriFoto();
await pagina.keyboard.press('1');
await pagina.keyboard.press('ArrowRight');
await pagina.keyboard.press('1');
await pagina.keyboard.press('ArrowLeft');
controlla((await fatte()).length === 0, 'all\'inizio nessuna foto è «fatta»');

await salvaUnaCopia();
await pagina.click('#cmd-togli-copia');
await pagina.click('#conferma-togli button[value="togli"]');
await pagina.waitForFunction(() => /è stata tolta/.test(document.getElementById('biglietto-testo').textContent));
await tornaAlTavolo();
controlla((await fatte()).length === 0 && await pagina.locator('#cmd-copie').isHidden(), 'una copia tolta subito con «Annulla il salvataggio» non si ricorda');

await salvaUnaCopia();
await tornaAlTavolo();
controlla(JSON.stringify(await fatte()) === '["a mare.png"]', 'salvata la copia, sul provino «a mare» porta il segno «fatta»', JSON.stringify(await fatte()));
controlla((await pagina.getAttribute('.miniatura[data-nome="a mare.png"]', 'aria-label')).includes('copia fatta'), 'chi usa un lettore di schermo sente «copia fatta»');
controlla(await pagina.locator('#cmd-copie').isVisible(), 'sul portatimbri compare «Copie»');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-fatta.png') });

// Una copia senza timbro, nella cartella «Menabò»
await vaiA('b bosco.png');
await salvaUnaCopia('Menabò');
await tornaAlTavolo();
controlla(JSON.stringify(await fatte()) === '["a mare.png","b bosco.png"]', 'anche una copia nella cartella «Menabò» fa «fatta» la foto');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'b bosco.png');
controlla(await pagina.evaluate(() => [...document.querySelectorAll('#segni-foto .fatta')].length) === 1, 'in camera oscura la foto mostra il segno «fatta»');
await pagina.click('#cmd-tavolo');

// ---------- 2. Dopo aver ricaricato la pagina ----------
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 1);
await apriFoto();
controlla(JSON.stringify(await fatte()) === '["a mare.png","b bosco.png"]', 'ricaricata la pagina, le copie si ricordano', JSON.stringify(await fatte()));

// ---------- 3. Aprire il timbro: «Da sistemare» e «Copie fatte» ----------
await pagina.dblclick('#timbri .timbro');
await pagina.waitForFunction(() => /Il timbro/.test(document.getElementById('nota-provino').textContent));
controlla(JSON.stringify(await linguette()) === '["Da sistemare · 1*","Copie fatte · 1"]', 'aprendo il timbro ci sono le due linguette, con quante foto', JSON.stringify(await linguette()));
controlla(JSON.stringify(await sulProvino()) === '["b bosco.png"]', '«Da sistemare» mostra le foto con il timbro che non hanno ancora una copia per lui', JSON.stringify(await sulProvino()));
await pagina.click('.linguetta:has-text("Copie fatte")');
await pagina.waitForFunction(() => document.querySelector('.miniatura')?.dataset.nome === 'a mare menabò.png');
controlla((await pagina.textContent('#nota-provino')).includes('una copia, dalla più recente'), '«Copie fatte» mostra la copia, e la nota lo dice', await pagina.textContent('#nota-provino'));
await pagina.waitForFunction(() => document.querySelector('.miniatura img'));
controlla(await pagina.evaluate(() => document.querySelector('.miniatura .impronta')?.textContent) === 'Blog', 'la copia porta il segno del suo timbro');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-copie-fatte.png') });

// Una copia si guarda, ma non si timbra
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'a mare menabò.png' && document.getElementById('foto').complete);
controlla(await pagina.evaluate(() => document.getElementById('foto').naturalWidth) === 80, 'in camera oscura si vede la copia, girata');
controlla((await pagina.textContent('#segni-foto')).includes('copia di a mare.png'), 'e si legge da quale foto viene');
await pagina.keyboard.press('1');
controlla((await pagina.textContent('#nota-timbri')).includes('Le copie non si timbrano'), 'il tasto 1 su una copia spiega che il timbro va sulla foto originale');
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('visore').hidden);

// ---------- 4. «Copie»: tutte le copie ----------
await pagina.click('#cmd-copie');
await pagina.waitForFunction(() => document.title === 'Copie · Menabò');
controlla(JSON.stringify(await sulProvino()) === '["b bosco menabò.png","a mare menabò.png"]', '«Copie» mostra tutte le copie, dalla più recente', JSON.stringify(await sulProvino()));
controlla((await pagina.textContent('#nota-provino')).includes('2 copie, dalla più recente') && await pagina.locator('.torna-cartella').isVisible(), 'la nota dice quante sono, e come tornare alla cartella');
await pagina.keyboard.press('p');
controlla((await pagina.textContent('#nota-muro')).includes('Nei progetti vanno le foto originali, non le copie') && await pagina.evaluate(() => document.querySelectorAll('.miniatura .puntina').length) === 0, 'il tasto P su una copia spiega che nei progetti vanno le foto originali', await pagina.textContent('#nota-muro'));
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '3-tutte-le-copie.png') });

// ---------- 5. Una copia cancellata fuori da Menabò ----------
await pagina.evaluate(async () => (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Foto')).getDirectoryHandle('Menabò')).removeEntry('b bosco menabò.png'));
await pagina.click('.torna-cartella');
await pagina.click('#cmd-copie');
await pagina.waitForFunction(() => document.querySelector('.miniatura[data-nome="b bosco menabò.png"] .vuota')?.textContent === 'Non c\'è più');
controlla(true, 'sul provino la copia cancellata dice «Non c\'è più»');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => !document.getElementById('cartolina').hidden);
controlla(await pagina.textContent('#cmd-togli-segno') === 'Dimentica questa copia', 'in camera oscura la scheda offre di dimenticarla');
await pagina.click('#cmd-togli-segno');
await pagina.waitForFunction(() => document.getElementById('visore').hidden && document.querySelectorAll('.miniatura').length === 1);
controlla(JSON.stringify(await sulProvino()) === '["a mare menabò.png"]', 'dimenticata, resta solo l\'altra copia');
await pagina.click('.torna-cartella');
await pagina.waitForFunction(() => /Dalla cartella/.test(document.getElementById('nota-provino').textContent));
controlla(JSON.stringify(await fatte()) === '["a mare.png"]', 'e «b bosco» non è più «fatta»', JSON.stringify(await fatte()));

// ---------- 6. Il permesso dimenticato ----------
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 1);
await pagina.evaluate(() => {
  const p = FileSystemHandle.prototype;
  window.__permesso = 'prompt';
  p.queryPermission = async function () { return window.__permesso; };
  p.requestPermission = async function () { window.__permesso = 'granted'; return 'granted'; };
});
await pagina.click('#cmd-copie');
await pagina.waitForFunction(() => document.querySelector('.nota-matita .permesso'));
const permessi = await pagina.evaluate(() => [...document.querySelectorAll('.nota-matita .permesso')].map((p) => p.textContent));
controlla(permessi.length === 1 && permessi[0].includes('Per vedere le foto di Blog serve il permesso'), 'senza permesso, la nota lo chiede per la cartella delle copie', JSON.stringify(permessi));
await pagina.click('.nota-matita .permesso button');
await pagina.waitForFunction(() => !document.querySelector('.nota-matita .permesso') && document.querySelectorAll('.miniatura img').length === 1);
controlla(true, 'dato il permesso, la copia si vede');

controlla(JSON.stringify(await impronte()) === JSON.stringify(originali), 'le foto originali non sono cambiate, byte per byte');
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
