// Prova della tappa 18d: un'altra disposizione e il salvataggio del collage.
//   node strumenti/prova-salva-collage.mjs
// Usa le otto foto disegnate di strumenti/visi.mjs. Controlla che «Un'altra disposizione» cambi davvero
// la disposizione; che il collage si salvi alla misura piena, nella sottocartella «Menabò» della cartella
// delle foto, con il nome proposto; che somigli a quello sullo schermo; che Menabò lo ricordi tra le copie;
// che «Lascia stare» a metà non lasci file; e che le foto originali non cambino.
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
const usciti = [];

const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await contesto.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname !== '127.0.0.1') { usciti.push(u.href); return route.abort(); }
  return route.continue();
});
await contesto.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(window.__cartella || 'Visi', { create: true });
});
const pagina = await contesto.newPage();
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.goto(url);
await scriviVisi(pagina);

// Le impronte dei file: nella cartella delle foto e nella sua «Menabò»
const impronte = (sotto = null) => pagina.evaluate(async (sotto) => {
  let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Visi');
  if (sotto) { try { d = await d.getDirectoryHandle(sotto); } catch { return {}; } }
  const out = {};
  for await (const [nome, h] of d.entries()) {
    if (h.kind !== 'file') continue;
    const b = await (await h.getFile()).arrayBuffer();
    out[nome] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  return out;
}, sotto);
const originali = await impronte();
const pronto = () => pagina.waitForFunction(() => document.getElementById('foglio-collage').dataset.affinato, null, { timeout: 90000 });
const disposizione = () => pagina.$$eval('.casella-collage', (li) => li.map((l) => `${l.dataset.i}:${l.style.left},${l.style.top},${l.style.width},${l.style.height}`).sort().join(' '));

await pagina.click('#cmd-apri-grande');
await pagina.waitForSelector('.miniatura[data-indice="7"]', { state: 'attached' });
await pagina.click('#cmd-collage');
await pronto();
controlla(!(await pagina.$eval('#cmd-salva-collage', (b) => b.disabled)), 'quando il collage è pronto, «Salva il collage» si può usare');

// ---------- 1. Un'altra disposizione ----------
const contaVolti = () => pagina.$$eval('.casella-collage', (li) => li.reduce((a, l) => a + Number(l.dataset.volti), 0));
const viste = [await disposizione()];
const volti = [await contaVolti()];
for (let k = 0; k < 3; k++) {
  await pagina.click('#cmd-altra-disposizione');
  controlla(await pagina.$eval('#cmd-salva-collage', (b) => b.disabled), `mentre ricompone, salvare aspetta (${k + 1})`);
  await pronto();
  viste.push(await disposizione());
  volti.push(await contaVolti());
}
controlla(new Set(viste).size === 4, '«Un\'altra disposizione» dà ogni volta una disposizione nuova', `${new Set(viste).size} diverse su 4`);
controlla(new Set(volti).size === 1, 'e i volti sul foglio restano gli stessi', volti.join(', '));

// ---------- 2. La scheda ----------
await pagina.selectOption('#misura-collage', '2480x3508');
await pronto();
await pagina.click('#cmd-salva-collage');
await pagina.waitForFunction(() => document.getElementById('scheda-collage').open);
const scheda = await pagina.evaluate(() => ({
  aperta: document.getElementById('scheda-collage').open,
  nome: document.getElementById('collage-nome').value,
  dove: document.getElementById('collage-dove').textContent,
  destini: document.getElementById('collage-destino').hidden,
  fuoco: document.activeElement.id,
}));
controlla(scheda.aperta && scheda.fuoco === 'collage-nome', 'la scheda si apre con il fuoco sul nome');
controlla(scheda.nome === 'collage Visi', 'il nome proposto è «collage» e il nome della cartella', scheda.nome);
controlla(scheda.dove === 'Nasce nella cartella «Menabò», dentro Visi. Misura 2480 × 3508 pixel.' && scheda.destini, 'la scheda dice dove nasce e quanto è grande', scheda.dove);

// «Lascia stare» mentre prepara: nessun file
await pagina.click('#cmd-salva-collage-ora');
await pagina.waitForFunction(() => /Preparo/.test(document.getElementById('collage-avanzamento').textContent));
await pagina.click('#modulo-collage button[value="lascia"]');
await pagina.waitForTimeout(800);
const dopoLascia = await impronte('Menabò');
controlla(!Object.keys(dopoLascia).length && !(await pagina.$eval('#scheda-collage', (d) => d.open)), '«Lascia stare» mentre prepara non lascia nessun file');

// ---------- 3. Salvare ----------
await pagina.click('#cmd-salva-collage');
await pagina.waitForFunction(() => document.getElementById('scheda-collage').open);
const inizio = Date.now();
await pagina.click('#cmd-salva-collage-ora');
await pagina.waitForFunction(() => !document.getElementById('scheda-collage').open, null, { timeout: 120000 });
const tempo = Date.now() - inizio;
const fatto = await pagina.$eval('#fatto-collage', (p) => p.textContent);
controlla(fatto === 'Fatto. Il file collage Visi.jpg è nella cartella «Menabò», dentro Visi.', 'il collage è salvato, e il cartellino lo dice', `${fatto} · ${(tempo / 1000).toFixed(1)} s`);
const salvato = await pagina.evaluate(async () => {
  const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Visi')).getDirectoryHandle('Menabò');
  const file = await (await d.getFileHandle('collage Visi.jpg')).getFile();
  const testa = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  const bm = await createImageBitmap(file);
  // il collage salvato e quello sullo schermo, alla stessa misura piccola
  const tela = document.getElementById('tela-collage');
  const w = tela.width, h = tela.height;
  const leggi = (sorgente) => {
    const c = new OffscreenCanvas(w, h);
    const g = c.getContext('2d');
    g.drawImage(sorgente, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  };
  const a = leggi(bm), b = leggi(tela);
  let somma = 0;
  for (let i = 0; i < a.length; i += 4) somma += (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
  return { jpeg: testa[0] === 0xff && testa[1] === 0xd8 && testa[2] === 0xff, w: bm.width, h: bm.height, diff: somma / (w * h), peso: file.size };
});
controlla(salvato.jpeg && salvato.w === 2480 && salvato.h === 3508, 'il file è un JPG alla misura piena', `${salvato.w} × ${salvato.h}, ${(salvato.peso / 1e6).toFixed(1)} MB`);
controlla(salvato.diff < 8, 'ed è lo stesso collage visto sullo schermo', `differenza media ${salvato.diff.toFixed(1)} su 255`);

// Menabò lo ricorda tra le copie, con le foto da cui nasce
const copia = await pagina.evaluate(() => new Promise((ok) => {
  const r = indexedDB.open('menabo');
  r.onsuccess = () => {
    const tutte = r.result.transaction('copie').objectStore('copie').getAll();
    tutte.onsuccess = () => {
      const c = tutte.result[tutte.result.length - 1];
      ok(c && { nome: c.nome, fonti: c.collage.length, w: c.w, h: c.h, quante: tutte.result.length });
    };
  };
}));
controlla(copia && copia.nome === 'collage Visi.jpg' && copia.fonti === 8 && copia.w === 2480, 'Menabò lo ricorda tra le copie, con le otto foto da cui nasce', JSON.stringify(copia));

// Un secondo collage non copre il primo
await pagina.click('#cmd-salva-collage');
await pagina.waitForFunction(() => document.getElementById('scheda-collage').open);
await pagina.click('#scheda-collage label:has(input[value="png"])');
controlla(await pagina.$eval('#collage-estensione', (s) => s.textContent) === '.png' && await pagina.$eval('#collage-qualita', (f) => f.hidden), 'in PNG la qualità non si sceglie');
await pagina.click('#cmd-salva-collage-ora');
await pagina.waitForFunction(() => !document.getElementById('scheda-collage').open, null, { timeout: 120000 });
await pagina.click('#cmd-salva-collage');
await pagina.waitForFunction(() => document.getElementById('scheda-collage').open);
await pagina.click('#cmd-salva-collage-ora');
await pagina.waitForFunction(() => !document.getElementById('scheda-collage').open, null, { timeout: 120000 });
const nomi = Object.keys(await impronte('Menabò')).sort();
controlla(JSON.stringify(nomi) === JSON.stringify(['collage Visi 2.jpg', 'collage Visi.jpg', 'collage Visi.png']), 'un collage nuovo non copre quelli di prima', nomi.join(', '));

// ---------- 4. Tra le copie, sul tavolo ----------
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('luminoso').hidden);
await pagina.click('#cmd-copie');
await pagina.waitForFunction(() => /collage/.test(document.querySelector('.miniatura[data-indice="0"]')?.getAttribute('aria-label') || ''), null, { timeout: 15000 }).catch(() => {});
const etichetta = await pagina.$eval('.miniatura[data-indice="0"]', (m) => m.getAttribute('aria-label'));
controlla(/collage di 8 foto/.test(etichetta), 'sul provino delle copie si dice da dove viene', etichetta);

// ---------- 5. Foto da due cartelle, in un progetto (D42) ----------
await scriviVisi(pagina, 'Altri');
await pagina.evaluate(() => { window.__cartella = 'Visi'; });
await pagina.click('#cmd-apri');
await pagina.waitForFunction(() => /ritratto|gruppo|bordo/.test(document.querySelector('.miniatura[data-indice="0"]')?.getAttribute('aria-label') || ''));
await pagina.click('#cmd-nuovo-progetto');
await pagina.fill('#progetto-nome', 'Gita');
await pagina.click('#modulo-progetto button[value="fatto"]');
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 1);
for (const i of [0, 1]) { await pagina.click(`.miniatura[data-indice="${i}"]`); await pagina.keyboard.press('p'); }
await pagina.evaluate(() => { window.__cartella = 'Altri'; });
await pagina.click('#cmd-apri');
await pagina.waitForFunction(() => /Altri/.test(document.body.textContent));
await pagina.waitForSelector('.miniatura[data-indice="7"]', { state: 'attached' });
for (const i of [2, 3, 4]) { await pagina.click(`.miniatura[data-indice="${i}"]`); await pagina.keyboard.press('p'); }
await pagina.click('#fogli .collage-foglio');
const riaperto = await pagina.evaluate(() => [document.getElementById('cmd-salva-collage').disabled, !document.getElementById('foglio-collage').dataset.affinato]);
controlla(riaperto.every(Boolean), 'riaprendo il tavolo luminoso, il collage di prima non si può salvare per sbaglio');
await pronto();
await pagina.click('#cmd-salva-collage');
await pagina.waitForFunction(() => document.getElementById('scheda-collage').open);
const misto = await pagina.evaluate(() => ({
  nome: document.getElementById('collage-nome').value,
  scelte: [...document.querySelectorAll('#collage-destino label')].map((l) => l.textContent),
  vista: !document.getElementById('collage-destino').hidden,
  dove: document.getElementById('collage-dove').textContent,
}));
controlla(misto.nome === 'collage Gita', 'dal progetto il nome è «collage» e il nome del progetto', misto.nome);
controlla(misto.vista && misto.scelte.join(' | ') === 'Altri · 3 foto | Visi · 2 foto' && /dentro Altri/.test(misto.dove), 'con foto da due cartelle propone quella che ne ha date di più, e lo dice', `${misto.scelte.join(' | ')} · ${misto.dove}`);
await pagina.click('#collage-destino label:has-text("Visi")');
controlla(/dentro Visi/.test(await pagina.$eval('#collage-dove', (p) => p.textContent)), 'e si può cambiare');
await pagina.click('#cmd-salva-collage-ora');
await pagina.waitForFunction(() => !document.getElementById('scheda-collage').open, null, { timeout: 120000 });
const nomiVisi = Object.keys(await impronte('Menabò'));
controlla(nomiVisi.includes('collage Gita.jpg'), 'il collage nasce nella cartella scelta', nomiVisi.join(', ') + ' · ' + await pagina.$eval('#fatto-collage', (p) => p.textContent));

const dopo = await impronte();
controlla(JSON.stringify(dopo) === JSON.stringify(originali), 'le foto originali non sono cambiate, byte per byte');
controlla(!errori.length, 'nessun errore nella console', [...new Set(errori)].join(' | '));
controlla(!usciti.length, 'nessuna richiesta fuori dal computer', usciti.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli falliti.` : '\nTutto a posto.');
process.exit(falliti ? 1 : 0);
