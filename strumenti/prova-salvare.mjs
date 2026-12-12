// Prova della tappa 9: salvare una copia.
//   node strumenti/prova-salvare.mjs [cartella-per-le-foto]
// La cartella è nello spazio privato del browser (OPFS), con immagini generate.
// Si provano tutti i formati in scrittura, la qualità, i nomi, l'assenza di metadati,
// l'annullamento del salvataggio, la domanda prima di chiudere la pagina,
// e i casi di errore uno per uno: permesso negato, disco pieno, scrittura interrotta,
// cartella sparita. In ogni caso: originale intatto, nessun file a metà, messaggio chiaro.
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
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
// Con la lingua del sistema in UTF-8: senza, Chromium su Linux scarica i file con le lettere accentate
// chiamandoli «download». È un limite del contenitore di prova, non dell'app.
const browser = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } });
const errori = [];
const usciti = [];

async function nuovaPagina(ridotta = false) {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1, acceptDownloads: true });
  await contesto.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1') return route.continue();
    usciti.push(u.href);
    return route.abort();
  });
  await contesto.addInitScript((ridotta) => {
    if (ridotta) { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; return; }
    // La cartella delle foto è "Quadri"; la scelta di un'altra cartella per le copie dà "Altrove"
    window.showDirectoryPicker = async (opzioni = {}) => {
      const radice = await navigator.storage.getDirectory();
      return opzioni.mode === 'readwrite'
        ? radice.getDirectoryHandle('Altrove', { create: true })
        : radice.getDirectoryHandle('Quadri');
    };
  }, ridotta);
  const pagina = await contesto.newPage();
  pagina.on('pageerror', (e) => errori.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await pagina.goto(url);
  return { contesto, pagina };
}

let { contesto, pagina } = await nuovaPagina();
await pagina.addScriptTag({ path: join(qui, 'prova/genera.js') });

// La cartella: "a quadri.png" con un angolo trasparente, "b segreta.jpg" con metadati da fotocamera,
// "c animata.gif"
await pagina.evaluate(async () => {
  const immagini = await window.generaImmaginiProva();
  const radice = await navigator.storage.getDirectory();
  const cartella = await radice.getDirectoryHandle('Quadri', { create: true });
  const scrivi = async (nome, dati) => {
    const w = await (await cartella.getFileHandle(nome, { create: true })).createWritable();
    await w.write(dati); await w.close();
  };
  const tela = document.createElement('canvas');
  tela.width = 400; tela.height = 300;
  const g = tela.getContext('2d');
  const riempi = (c, x, y) => { g.fillStyle = c; g.fillRect(x, y, 200, 150); };
  riempi('rgb(220,40,40)', 0, 0); riempi('rgb(40,170,60)', 200, 0); riempi('rgb(40,70,200)', 0, 150); riempi('rgb(230,200,40)', 200, 150);
  g.clearRect(0, 0, 40, 40); // l'angolo trasparente: in JPG e BMP deve diventare bianco
  await scrivi('a quadri.png', await new Promise((ok) => tela.toBlob(ok, 'image/png')));

  // Un JPG con un blocco EXIF (con una descrizione e una posizione finte) e un commento
  const jpg = new Uint8Array(await (await new Promise((ok) => tela.toBlob(ok, 'image/jpeg', 0.9))).arrayBuffer());
  const testo = new TextEncoder().encode('SEGRETO posizione 45.0N 9.0E\0');
  const tiff = [0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x0e, 0, 2, 0, 0, 0, testo.length, 0, 0, 0, 26, 0, 0, 0, 0, ...testo];
  const app1 = [0xff, 0xe1, 0, 2 + 6 + tiff.length, 0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const commento = new TextEncoder().encode('SEGRETO fotocamera finta');
  const com = [0xff, 0xfe, 0, 2 + commento.length, ...commento];
  const conMetadati = new Uint8Array(jpg.length + app1.length + com.length);
  conMetadati.set(jpg.subarray(0, 2));
  conMetadati.set(app1, 2);
  conMetadati.set(com, 2 + app1.length);
  conMetadati.set(jpg.subarray(2), 2 + app1.length + com.length);
  await scrivi('b segreta.jpg', conMetadati);
  await scrivi('c animata.gif', new Uint8Array(immagini.find((i) => i.nome.endsWith('.gif')).bytes));
});

// ---------- Strumenti della prova ----------
const cartellaOPFS = (percorso) => `(async () => { let c = await navigator.storage.getDirectory(); for (const p of ${JSON.stringify(percorso)}) c = await c.getDirectoryHandle(p); return c; })()`;
// Tutto quello che c'è in una cartella, anche dentro le sottocartelle (e i file nascosti, come quelli temporanei)
const contenuto = (percorso) => pagina.evaluate(async (codice) => {
  const elenco = [];
  const giro = async (c, prefisso) => {
    for await (const [nome, h] of c.entries()) {
      if (h.kind === 'directory') { elenco.push(prefisso + nome + '/'); await giro(h, prefisso + nome + '/'); }
      else elenco.push(prefisso + nome);
    }
  };
  try { await giro(await eval(codice), ''); } catch { return null; }
  return elenco.sort();
}, cartellaOPFS(percorso));
const leggi = (percorso, nome) => pagina.evaluate(async ({ codice, nome }) => {
  const c = await eval(codice);
  return [...new Uint8Array(await (await (await c.getFileHandle(nome)).getFile()).arrayBuffer())];
}, { codice: cartellaOPFS(percorso), nome });
const impronta = (nome) => pagina.evaluate(async ({ codice, nome }) => {
  const c = await eval(codice);
  const h = await crypto.subtle.digest('SHA-256', await (await (await c.getFileHandle(nome)).getFile()).arrayBuffer());
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}, { codice: cartellaOPFS(['Quadri']), nome });
// Misure e colori di un'immagine salvata, decodificata dal browser
const guardaFile = (percorso, nome) => pagina.evaluate(async ({ codice, nome }) => {
  const c = await eval(codice);
  const file = await (await c.getFileHandle(nome)).getFile();
  const bmp = await createImageBitmap(file);
  const t = document.createElement('canvas');
  t.width = bmp.width; t.height = bmp.height;
  const g = t.getContext('2d');
  g.drawImage(bmp, 0, 0);
  // l'angolo trasparente era in alto a sinistra: girando a destra va in alto a destra
  const punto = (fx, fy) => [...g.getImageData(Math.floor(t.width * fx), Math.floor(t.height * fy), 1, 1).data];
  return { w: bmp.width, h: bmp.height, angolo: [...g.getImageData(t.width - 2, 1, 1, 1).data], colori: [punto(0.25, 0.25), punto(0.75, 0.25), punto(0.75, 0.75), punto(0.25, 0.75)] };
}, { codice: cartellaOPFS(percorso), nome });
const vicino = (a, b, tolleranza = 14) => b.every((x, i) => Math.abs(a[i] - x) <= tolleranza);

const scheda = pagina.locator('#scheda-salva');
const erroreScheda = pagina.locator('#salva-errore');
const biglietto = pagina.locator('#biglietto');
async function apriScheda() {
  await pagina.click('#cmd-salva');
  await pagina.waitForFunction(() => document.getElementById('scheda-salva').open && /^Peserà/.test(document.getElementById('salva-peso').textContent));
}
async function salva() {
  await pagina.click('#cmd-salva-copia');
  await pagina.waitForFunction(() => !document.getElementById('biglietto').hidden || !document.getElementById('salva-errore').hidden);
}
async function scegliFormato(valore, qualita) {
  await pagina.click(`#scheda-salva input[name="formato"][value="${valore}"] + span`);
  if (qualita) await pagina.click(`#scheda-salva input[name="qualita"][value="${qualita}"] + span`);
  await pagina.waitForFunction(() => /^Peserà/.test(document.getElementById('salva-peso').textContent));
}
const lasciaScheda = () => pagina.click('#scheda-salva button[value="lascia"]');
const vuoleChiedere = () => pagina.evaluate(() => {
  const e = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
});
const foto = async (n) => {
  await pagina.keyboard.press(n);
  await pagina.waitForFunction(() => document.getElementById('foto').complete);
};

// ---------- 1. La scheda, sulla prima foto ----------
const originali = { a: await impronta('a quadri.png'), b: await impronta('b segreta.jpg'), c: await impronta('c animata.gif') };
await pagina.click('#cmd-apri-grande');
await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'a quadri.png' && document.getElementById('foto').complete);
await pagina.click('#cmd-sistema');
controlla(await pagina.locator('#cmd-salva').isVisible(), 'sul banco c\'è il timbro per salvare una copia');
controlla(!(await vuoleChiedere()), 'senza modifiche, chiudere la pagina non chiede nulla');
await pagina.click('#cmd-ruota-destra');
controlla(await vuoleChiedere(), 'con modifiche non salvate, il browser chiede prima di chiudere o ricaricare la pagina');

await pagina.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s');
await pagina.waitForFunction(() => document.getElementById('scheda-salva').open && /^Peserà/.test(document.getElementById('salva-peso').textContent));
controlla(true, 'Ctrl+S (⌘S sul Mac) apre la scheda per salvare');
const s1 = await pagina.evaluate(() => ({
  nome: document.getElementById('salva-nome').value,
  estensione: document.getElementById('salva-estensione').textContent,
  formato: document.querySelector('#scheda-salva input[name="formato"]:checked').value,
  qualita: !document.getElementById('salva-qualita').hidden,
  dove: document.getElementById('salva-dove').textContent,
  fuoco: document.activeElement.id,
}));
controlla(s1.nome === 'a quadri menabò' && s1.estensione === '.png', 'il nome è già pronto: «a quadri menabò» .png', JSON.stringify(s1));
controlla(s1.formato === 'png' && !s1.qualita, 'il formato è quello della foto, e per PNG non c\'è qualità da scegliere');
controlla(s1.dove === 'Nasce nella cartella «Menabò», dentro Quadri.', 'la scheda dice dove nasce la copia', s1.dove);
controlla(s1.fuoco === 'salva-nome', 'si può scrivere subito il nome');
await scegliFormato('jpg');
controlla(await pagina.locator('#salva-qualita').isVisible() && await pagina.locator('#salva-qualita input[value="buona"]').isChecked(), 'per JPG compaiono le tre qualità, con «Buona» già scelta');
controlla(await pagina.textContent('#salva-estensione') === '.jpg', 'cambiando formato cambia l\'estensione');
await scegliFormato('png');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-scheda.png') });

// ---------- 2. Gli errori, prima che esista la cartella «Menabò» ----------
const primaDegliErrori = await contenuto(['Quadri']);
async function provaErrore(descrizione, guasto, frase, altra = true) {
  await pagina.evaluate(guasto);
  await salva();
  const testo = await erroreScheda.textContent();
  controlla(await erroreScheda.isVisible() && testo.includes(frase), `${descrizione}: un messaggio chiaro`, testo);
  controlla(await pagina.locator('#cmd-altra-cartella').isVisible() === altra, `${descrizione}: ${altra ? 'si può scegliere un\'altra cartella' : 'nessuna altra cartella da proporre'}`);
  controlla(await scheda.isVisible() && await biglietto.isHidden(), `${descrizione}: la scheda resta aperta, niente messaggio di riuscita`);
  const dopo = await contenuto(['Quadri']);
  controlla(JSON.stringify(dopo) === JSON.stringify(primaDegliErrori), `${descrizione}: nessun file a metà, nessuna cartella lasciata`, JSON.stringify(dopo));
  controlla(await impronta('a quadri.png') === originali.a, `${descrizione}: l'originale è intatto`);
  await pagina.evaluate(() => window.__ripara && window.__ripara());
}

await provaErrore('permesso negato', () => {
  const p = FileSystemHandle.prototype;
  const q = p.queryPermission, r = p.requestPermission;
  p.queryPermission = async () => 'prompt';
  p.requestPermission = async () => 'denied';
  window.__ripara = () => { p.queryPermission = q; p.requestPermission = r; };
}, 'non mi ha dato il permesso di scrivere nella cartella Quadri');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-permesso.png') });

await provaErrore('disco pieno', () => {
  const p = FileSystemWritableFileStream.prototype;
  const w = p.write;
  p.write = async function () { throw new DOMException('Spazio esaurito', 'QuotaExceededError'); };
  window.__ripara = () => { p.write = w; };
}, 'Sul disco non c\'è più posto. Non è rimasto nessun file a metà.');

await provaErrore('scrittura interrotta a metà', () => {
  const p = FileSystemWritableFileStream.prototype;
  const w = p.write, c = p.close;
  // Scrive solo la prima metà, poi si interrompe
  p.write = async function (dati) { await w.call(this, dati.slice(0, Math.floor(dati.size / 2))); };
  p.close = async function () { throw new DOMException('Interrotta', 'AbortError'); };
  window.__ripara = () => { p.write = w; p.close = c; };
}, 'La scrittura si è interrotta. Non è rimasto nessun file a metà.');

// (la copia PNG era già pronta per il peso: si prova con un formato nuovo)
await lasciaScheda();
await apriScheda();
await pagina.evaluate(() => {
  const t = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null); };
  window.__ripara = () => { HTMLCanvasElement.prototype.toBlob = t; };
});
await pagina.click('#scheda-salva input[value="webp"] + span');
await salva();
controlla((await erroreScheda.textContent()).includes('Non riesco a preparare la copia in questo formato') && await pagina.locator('#cmd-altra-cartella').isHidden(), 'se il browser non sa scrivere un formato, la scheda lo dice e propone un altro formato');
controlla(JSON.stringify(await contenuto(['Quadri'])) === JSON.stringify(primaDegliErrori), 'e non resta nessun file');
await pagina.evaluate(() => window.__ripara());
controlla(await pagina.evaluate(() => document.getElementById('dopo').dataset.quarti) === '1', 'dopo gli errori le modifiche sono ancora tutte lì');

// ---------- 3. Salvare davvero ----------
await scegliFormato('png');
await salva();
let elenco = await contenuto(['Quadri', 'Menabò']);
controlla(JSON.stringify(elenco) === '["a quadri menabò.png"]', 'la copia nasce nella sottocartella «Menabò», creata al primo salvataggio', JSON.stringify(elenco));
const bigliettoTesto = await pagina.textContent('#biglietto-testo');
controlla(bigliettoTesto === 'Fatto. La copia a quadri menabò.png è nella cartella «Menabò», dentro Quadri.', 'il messaggio finale dice nome e cartella', bigliettoTesto);
controlla(await scheda.isHidden() && await pagina.locator('#cmd-togli-copia').isVisible(), 'la scheda si chiude e il messaggio offre «Annulla»');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '3-fatto.png') });
let vista = await guardaFile(['Quadri', 'Menabò'], 'a quadri menabò.png');
// Girata a destra: in alto a sinistra il blu, in alto a destra il rosso, in basso a destra il verde, in basso a sinistra il giallo
controlla(vista.w === 300 && vista.h === 400, 'la copia è girata: 300 × 400', `${vista.w}×${vista.h}`);
controlla(vicino(vista.colori[0], [40, 70, 200, 255]) && vicino(vista.colori[1], [220, 40, 40, 255]) && vicino(vista.colori[2], [40, 170, 60, 255]) && vicino(vista.colori[3], [230, 200, 40, 255]), 'e ha i colori al posto giusto', JSON.stringify(vista.colori));
controlla(vista.angolo[3] === 0 && (await contenuto(['Quadri'])).length === 5, 'in PNG la trasparenza resta; nella cartella delle foto non è cambiato altro');
controlla(!(await vuoleChiedere()), 'dopo il salvataggio, chiudere la pagina non chiede più nulla');

// Lo stesso nome un'altra volta: non si sovrascrive, si aggiunge un numero
await apriScheda();
await salva();
controlla((await pagina.textContent('#biglietto-testo')).includes('a quadri menabò 2.png'), 'con un nome che c\'è già, la copia prende un numero: «a quadri menabò 2.png»');
controlla(JSON.stringify(await leggi(['Quadri', 'Menabò'], 'a quadri menabò.png')).length > 100, 'e la prima copia resta com\'era');

// Un nome scritto a mano, con caratteri che i sistemi non accettano
await apriScheda();
await pagina.fill('#salva-nome', '  copertina/blog: mare?.png ');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => !document.getElementById('biglietto').hidden);
controlla((await contenuto(['Quadri', 'Menabò'])).includes('copertina blog mare.png'), 'un nome scritto a mano si pulisce dai caratteri vietati, e Invio salva', JSON.stringify(await contenuto(['Quadri', 'Menabò'])));

// ---------- 4. Tutti i formati in scrittura, senza metadati ----------
const testo = (b) => Buffer.from(b).toString('latin1');
const pesi = {};
for (const q of ['leggera', 'buona', 'massima']) {
  await apriScheda();
  await pagina.fill('#salva-nome', `jpg ${q}`);
  await scegliFormato('jpg', q);
  const previsto = await pagina.textContent('#salva-peso');
  await salva();
  const b = await leggi(['Quadri', 'Menabò'], `jpg ${q}.jpg`);
  pesi[q] = b.length;
  controlla(b[0] === 0xff && b[1] === 0xd8 && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9, `JPG ${q}: un JPG intero`);
  const kb = Math.max(1, Math.round(b.length / 1024));
  controlla(previsto === `Peserà ${kb} KB.`, `JPG ${q}: il peso previsto è quello vero`, `${previsto} / ${kb} KB`);
}
controlla(pesi.leggera < pesi.buona && pesi.buona < pesi.massima, 'le tre qualità pesano in ordine: leggera, buona, massima', JSON.stringify(pesi));
vista = await guardaFile(['Quadri', 'Menabò'], 'jpg buona.jpg');
controlla(vista.w === 300 && vista.h === 400 && vicino(vista.colori[1], [220, 40, 40, 255], 20), 'il JPG è girato e ha i colori giusti');
controlla(vicino(vista.angolo, [255, 255, 255, 255], 6), 'in JPG la parte trasparente diventa bianca, non nera', JSON.stringify(vista.angolo));

await apriScheda();
await pagina.fill('#salva-nome', 'copia webp');
await scegliFormato('webp', 'massima');
await salva();
let b = await leggi(['Quadri', 'Menabò'], 'copia webp.webp');
controlla(testo(b.slice(0, 4)) === 'RIFF' && testo(b.slice(8, 12)) === 'WEBP', 'WebP: un WebP vero');
vista = await guardaFile(['Quadri', 'Menabò'], 'copia webp.webp');
controlla(vista.w === 300 && vista.h === 400 && vicino(vista.colori[2], [40, 170, 60, 255], 20) && vista.angolo[3] < 10, 'WebP: girato, colori giusti, trasparenza tenuta');

await apriScheda();
await pagina.fill('#salva-nome', 'copia bmp');
await scegliFormato('bmp');
controlla(await pagina.locator('#salva-qualita').isHidden(), 'BMP: nessuna qualità da scegliere');
await salva();
b = await leggi(['Quadri', 'Menabò'], 'copia bmp.bmp');
const dv = new DataView(Uint8Array.from(b).buffer);
controlla(testo(b.slice(0, 2)) === 'BM' && dv.getUint32(2, true) === b.length && dv.getInt32(18, true) === 300 && dv.getInt32(22, true) === 400 && dv.getUint16(28, true) === 24, 'BMP: intestazione giusta, 300 × 400, 24 bit');
vista = await guardaFile(['Quadri', 'Menabò'], 'copia bmp.bmp');
controlla(vicino(vista.colori[0], [40, 70, 200, 255], 0) && vicino(vista.colori[3], [230, 200, 40, 255], 0) && vicino(vista.angolo, [255, 255, 255, 255], 0), 'BMP: i colori esatti, e il trasparente diventa bianco');

// Metadati: la foto con EXIF e commento, salvata in tutti i formati
await pagina.keyboard.press('Escape'); // il biglietto resta: Esc riporta a guardare (le modifiche sono salvate)
await pagina.waitForFunction(() => document.getElementById('banco-lavoro').hidden);
await foto('ArrowRight');
controlla(await pagina.evaluate(() => document.getElementById('foto').dataset.nome) === 'b segreta.jpg', 'si passa alla foto con i metadati');
await pagina.click('#cmd-sistema');
await pagina.click('#cmd-specchia');
const segni = (b) => {
  const t = testo(b);
  const trovati = [];
  if (t.includes('SEGRETO')) trovati.push('testo segreto');
  if (t.includes('Exif')) trovati.push('Exif');
  if (/XMP|xmp|<x:/.test(t)) trovati.push('XMP');
  if (/tEXt|iTXt|zTXt|eXIf|tIME|iCCP/.test(t)) trovati.push('blocchi PNG');
  if (/EXIF|ICCP/.test(t)) trovati.push('blocchi WebP');
  for (let i = 2; i < b.length - 1 && b[0] === 0xff; ) { // i segmenti del JPG, fino ai dati
    if (b[i] !== 0xff) break;
    const m = b[i + 1];
    if (m === 0xda) break;
    if ((m >= 0xe1 && m <= 0xef) || m === 0xfe) trovati.push('segmento ' + m.toString(16));
    i += 2 + (b[i + 2] << 8 | b[i + 3]);
  }
  return trovati;
};
controlla(segni(await leggi(['Quadri'], 'b segreta.jpg')).length >= 2, 'l\'originale ha davvero i metadati (la prova li riconosce)');
for (const f of ['jpg', 'png', 'webp', 'bmp']) {
  await apriScheda();
  if (f === 'jpg') controlla(await pagina.inputValue('#salva-nome') === 'b segreta menabò', 'il nome pronto viene dalla foto');
  await scegliFormato(f);
  await salva();
  const nome = `b segreta menabò.${f}`;
  const trovati = segni(await leggi(['Quadri', 'Menabò'], nome));
  controlla(trovati.length === 0, `${f.toUpperCase()}: nella copia non resta nessun metadato`, trovati.join(', '));
}
controlla(await impronta('b segreta.jpg') === originali.b, 'l\'originale con i metadati non è cambiato');

// ---------- 5. Annullare il salvataggio ----------
await pagina.click('#cmd-togli-copia');
const conferma = pagina.locator('#conferma-togli');
controlla(await conferma.isVisible() && (await pagina.textContent('#togli-testo')).includes('b segreta menabò.bmp'), '«Annulla» chiede conferma, con il nome della copia');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '4-togli.png') });
await pagina.click('#conferma-togli button[value="tieni"]');
controlla((await contenuto(['Quadri', 'Menabò'])).includes('b segreta menabò.bmp'), '«Tieni la copia» la lascia dov\'è');
await pagina.click('#cmd-togli-copia');
await pagina.click('#conferma-togli button[value="togli"]');
await pagina.waitForFunction(() => /tolta/.test(document.getElementById('biglietto-testo').textContent));
elenco = await contenuto(['Quadri', 'Menabò']);
controlla(!elenco.includes('b segreta menabò.bmp') && elenco.includes('b segreta menabò.webp'), '«Togli la copia» toglie solo quella appena fatta', JSON.stringify(elenco));
controlla(await pagina.locator('#cmd-togli-copia').isHidden(), 'dopo averla tolta, «Annulla» non c\'è più');
controlla(await vuoleChiedere(), 'tolta la copia, le modifiche tornano da salvare: chiudere la pagina chiede di nuovo...');
await pagina.click('#cmd-guarda');
controlla(await pagina.locator('#conferma-lascia').isVisible(), '...e tornando a guardare si chiede conferma');
await pagina.click('#conferma-lascia button[value="lascia"]');

// Una copia cambiata da altri dopo il salvataggio non si toglie
await pagina.click('#cmd-sistema');
await pagina.click('#cmd-ruota-sinistra');
await apriScheda();
await pagina.fill('#salva-nome', 'cambiata');
await salva();
await pagina.evaluate(async () => {
  const c = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Quadri')).getDirectoryHandle('Menabò');
  const w = await (await c.getFileHandle('cambiata.jpg')).createWritable();
  await w.write(new Uint8Array([1, 2, 3])); await w.close();
});
await pagina.click('#cmd-togli-copia');
await pagina.click('#conferma-togli button[value="togli"]');
await pagina.waitForFunction(() => /cambiata dopo il salvataggio/.test(document.getElementById('biglietto-testo').textContent));
controlla((await contenuto(['Quadri', 'Menabò'])).includes('cambiata.jpg'), 'una copia cambiata da altri dopo il salvataggio non si toglie');
await pagina.click('#cmd-chiudi-biglietto');
await pagina.click('#cmd-guarda');
await pagina.waitForFunction(() => document.getElementById('banco-lavoro').hidden);

// ---------- 6. Le GIF escono in PNG ----------
await foto('ArrowRight');
await pagina.click('#cmd-sistema');
await pagina.click('#cmd-ruota-destra');
await apriScheda();
const gif = await pagina.evaluate(() => ({
  formato: document.querySelector('#scheda-salva input[name="formato"]:checked').value,
  aiuto: document.getElementById('salva-aiuto-formato').textContent,
  gif: !!document.querySelector('#scheda-salva input[value="gif"]'),
}));
controlla(gif.formato === 'png' && !gif.gif && gif.aiuto.includes('GIF'), 'da una GIF la copia esce in PNG, e la scheda lo dice', JSON.stringify(gif));
await salva();
vista = await guardaFile(['Quadri', 'Menabò'], 'c animata menabò.png');
controlla(vista.w === 80 && vista.h === 120, 'la GIF girata è un PNG 80 × 120', `${vista.w}×${vista.h}`);
controlla(await impronta('c animata.gif') === originali.c && await impronta('a quadri.png') === originali.a, 'gli originali sono intatti, byte per byte');

// ---------- 7. La cartella sparita, e un'altra cartella ----------
await pagina.click('#cmd-ruota-destra');
await pagina.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('Quadri', { recursive: true }));
await apriScheda();
await salva();
controlla((await erroreScheda.textContent()).includes('La cartella Quadri non c\'è più') && await pagina.locator('#cmd-altra-cartella').isVisible(), 'cartella sparita: il messaggio lo dice e propone di sceglierne un\'altra', await erroreScheda.textContent());
controlla(await contenuto(['Quadri']) === null, 'e non ricrea la cartella sparita');
await pagina.click('#cmd-altra-cartella');
await pagina.waitForFunction(() => !document.getElementById('biglietto').hidden);
controlla(JSON.stringify(await contenuto(['Altrove'])) === '["c animata menabò.png"]', 'con un\'altra cartella, la copia nasce lì, senza sottocartella');
controlla((await pagina.textContent('#biglietto-testo')).includes('nella cartella Altrove'), 'e il messaggio dice la cartella nuova');
await pagina.click('#cmd-salva');
controlla((await pagina.textContent('#salva-dove')) === 'Nasce nella cartella Altrove.', 'la cartella scelta resta per le copie successive');
await lasciaScheda();
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await contesto.close();

// ---------- 8. Nel modo ridotto (Safari, Firefox) la copia va nei Download ----------
({ contesto, pagina } = await nuovaPagina(true));
const base = mkdtempSync(join(tmpdir(), 'menabo-salvare-'));
const cartella = join(base, 'Disegni');
mkdirSync(cartella);
const png = await pagina.evaluate(async () => {
  const t = document.createElement('canvas'); t.width = 60; t.height = 40;
  const g = t.getContext('2d'); g.fillStyle = 'rgb(200,40,40)'; g.fillRect(0, 0, 60, 40);
  return [...new Uint8Array(await (await new Promise((ok) => t.toBlob(ok, 'image/png'))).arrayBuffer())];
});
writeFileSync(join(cartella, 'disegno.png'), Buffer.from(png));
const [finestra] = await Promise.all([pagina.waitForEvent('filechooser'), pagina.click('#cmd-apri-grande')]);
await finestra.setFiles(cartella);
await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').complete && document.getElementById('foto').dataset.nome);
await pagina.click('#cmd-sistema');
await pagina.click('#cmd-ruota-destra');
await apriScheda();
controlla((await pagina.textContent('#salva-dove')) === 'Il browser la mette nella cartella dei Download.', 'nel modo ridotto la scheda dice che la copia va nei Download');
const [scarico] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#cmd-salva-copia')]);
await pagina.waitForFunction(() => !document.getElementById('biglietto').hidden);
controlla(scarico.suggestedFilename() === 'disegno menabò.png', 'il file scaricato ha il nome pronto', scarico.suggestedFilename());
const percorso = await scarico.path();
const scaricato = (await import('node:fs')).readFileSync(percorso);
controlla(scaricato.readUInt32BE(16) === 40 && scaricato.readUInt32BE(20) === 60, 'ed è la foto girata (40 × 60)');
controlla((await pagina.textContent('#biglietto-testo')).includes('cartella dei Download') && await pagina.locator('#cmd-togli-copia').isHidden(), 'il messaggio dice Download, e non offre di togliere un file che Menabò non può toccare');
await contesto.close();

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
