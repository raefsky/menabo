// Prova della tappa 16: le proposte di taglio e «Al suo posto» (D18, D35).
//   node strumenti/prova-proposte.mjs [cartella-per-le-foto]
// La foto di prova ha un fondo quasi uniforme e un soggetto pieno di dettagli in alto a destra:
// ogni proposta deve contenerlo. Si provano le proporzioni con una forma e con «Libera»,
// il clic su una proposta, annullare, girare la foto, e le tre misure di «Al suo posto».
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
const vicino = (a, b, tolleranza) => Math.abs(a - b) <= tolleranza;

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

// "soggetto.png": 1200 × 800, fondo sabbia con un velo di grana; in alto a destra, nel riquadro
// da (780, 130) a (1020, 370), un disco a spicchi colorati con righe sottili
const SOGGETTO = { x0: 780 / 1200, y0: 130 / 800, x1: 1020 / 1200, y1: 370 / 800 };
await pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const cartella = await radice.getDirectoryHandle('Foto', { create: true });
  await radice.getDirectoryHandle('Copie', { create: true });
  const t = document.createElement('canvas'); t.width = 1200; t.height = 800;
  const g = t.getContext('2d');
  g.fillStyle = 'rgb(214,200,170)'; g.fillRect(0, 0, 1200, 800);
  let seme = 7;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(120,100,80,${0.05 * caso()})`; g.fillRect(caso() * 1200, caso() * 800, 2, 2); }
  const colori = ['#c0392b', '#2c4f86', '#f1c40f', '#1f6a3f', '#7a2f5c', '#e67e22'];
  for (let s = 0; s < 12; s++) {
    g.beginPath(); g.moveTo(900, 250); g.arc(900, 250, 120, (s * Math.PI) / 6, ((s + 1) * Math.PI) / 6); g.closePath();
    g.fillStyle = colori[s % colori.length]; g.fill();
  }
  g.strokeStyle = '#111'; g.lineWidth = 2;
  for (let r = 20; r <= 120; r += 14) { g.beginPath(); g.arc(900, 250, r, 0, 2 * Math.PI); g.stroke(); }
  const f = await (await cartella.getFileHandle('soggetto.png', { create: true })).createWritable();
  await f.write(await new Promise((ok) => t.toBlob(ok, 'image/png'))); await f.close();
});
const impronta = () => pagina.evaluate(async () => {
  const f = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Foto')).getFileHandle('soggetto.png');
  const h = await crypto.subtle.digest('SHA-256', await (await f.getFile()).arrayBuffer());
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
});
const improntaIniziale = await impronta();

// Il taglio attuale, in frazioni della foto girata
const taglio = () => pagina.evaluate(() => {
  const s = document.getElementById('taglio').style;
  return { x: parseFloat(s.left) / 100, y: parseFloat(s.top) / 100, w: parseFloat(s.width) / 100, h: parseFloat(s.height) / 100 };
});
const misure = () => pagina.evaluate(() => ({ w: Number(document.getElementById('dopo').dataset.larghezzaFinale), h: Number(document.getElementById('dopo').dataset.altezzaFinale) }));
const quanteProposte = () => pagina.locator('#elenco-proposte .proposta').count();
// Clicca ogni proposta e ne legge il taglio; alla fine annulla tutti i passi fatti
async function tagliDelleProposte() {
  const n = await quanteProposte();
  const tagli = [];
  for (let i = 0; i < n; i++) {
    await pagina.click(`#elenco-proposte .proposta[data-n="${i}"]`);
    tagli.push({ ...(await taglio()), px: await misure(), scelta: await pagina.getAttribute(`#elenco-proposte .proposta[data-n="${i}"]`, 'aria-pressed') });
  }
  for (let i = 0; i < n; i++) if (await pagina.locator('#cmd-annulla').isEnabled()) await pagina.click('#cmd-annulla');
  return tagli;
}
const contiene = (t, s, margine = 0.01) => t.x <= s.x0 + margine && t.y <= s.y0 + margine && t.x + t.w >= s.x1 - margine && t.y + t.h >= s.y1 - margine;

// ---------- Il timbro con una forma, e la foto sul banco ----------
await pagina.click('#cmd-nuovo-timbro');
await pagina.fill('#timbro-nome', 'Podcast');
await pagina.evaluate(() => { window.__prossima = 'Copie'; });
await pagina.click('#cmd-timbro-cartella');
await pagina.waitForFunction(() => document.getElementById('timbro-cartella').textContent.includes('Copie'));
await pagina.fill('#forma-nome', 'Copertina');
await pagina.fill('#forma-larghezza', '400');
await pagina.fill('#forma-altezza', '400');
await pagina.click('#modulo-timbro button[value="fatto"]');
await pagina.waitForFunction(() => !document.getElementById('scheda-timbro').open);
await pagina.click('#cmd-apri-grande');
await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
await pagina.keyboard.press('1');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').complete && document.getElementById('foto').dataset.nome === 'soggetto.png');
await pagina.click('#cmd-sistema');
controlla(await pagina.locator('#cmd-proposte').isHidden(), 'senza squadrette, «Proposte» non si vede');
await pagina.click('#cmd-squadrette');
controlla(await pagina.locator('#cmd-proposte').isVisible() && await pagina.locator('#cmd-al-suo-posto').isVisible(), 'con le squadrette, nella fila delle forme ci sono «Proposte» e «Al suo posto»');

// ---------- 1. Con «Libera» ----------
await pagina.click('#cmd-proposte');
controlla(await pagina.locator('#proposte').isVisible() && await pagina.getAttribute('#cmd-proposte', 'aria-pressed') === 'true', '«Proposte» apre il foglietto sotto la foto');
let n = await quanteProposte();
controlla(n >= 3 && n <= 4, 'ci sono tre o quattro proposte', String(n));
let tagli = await tagliDelleProposte();
controlla(tagli.every((t) => contiene(t, SOGGETTO)), 'con «Libera», ogni proposta contiene il soggetto', JSON.stringify(tagli.map((t) => [t.x, t.y, t.w, t.h].map((v) => v.toFixed(2)))));
controlla(tagli.every((t) => vicino(t.w / t.h, 1, 0.02)), 'e tiene le proporzioni della foto', JSON.stringify(tagli.map((t) => (t.w / t.h).toFixed(3))));
controlla(tagli.every((t) => t.w < 0.999), 'nessuna proposta è la foto intera');
controlla(tagli.every((t) => t.scelta === 'true'), 'la proposta scelta è segnata');
controlla(new Set(tagli.map((t) => `${t.x.toFixed(2)} ${t.y.toFixed(2)} ${t.w.toFixed(2)}`)).size === tagli.length, 'le proposte sono diverse tra loro');
const m0 = await misure();
controlla(m0.w === 1200 && m0.h === 800 && await pagina.locator('#cmd-annulla').isDisabled(), 'annullando, si torna alla foto intera: ogni proposta scelta era un passo');
if (cartellaFoto) {
  await pagina.click('#elenco-proposte .proposta[data-n="1"]');
  await pagina.mouse.move(640, 60);
  await pagina.screenshot({ path: join(cartellaFoto, '1-proposte.png') });
  await pagina.click('#cmd-annulla');
}

// ---------- 2. Con la forma Copertina ----------
await pagina.click('#elenco-forme .forma:has-text("Copertina")');
await pagina.waitForFunction(() => document.querySelectorAll('#elenco-proposte .proposta').length >= 3);
const miniature = await pagina.evaluate(() => [...document.querySelectorAll('#elenco-proposte canvas')].map((c) => c.width / c.height));
controlla(miniature.every((r) => vicino(r, 1, 0.03)), 'scelta la forma, le miniature diventano quadrate', JSON.stringify(miniature));
tagli = await tagliDelleProposte();
controlla(tagli.every((t) => contiene(t, SOGGETTO)), 'con la forma Copertina, ogni proposta contiene il soggetto', JSON.stringify(tagli.map((t) => [t.x, t.y, t.w, t.h].map((v) => v.toFixed(2)))));
controlla(tagli.every((t) => vicino((t.w * 1200) / (t.h * 800), 1, 0.02)), 'e ha le sue proporzioni: un quadrato', JSON.stringify(tagli.map((t) => ((t.w * 1200) / (t.h * 800)).toFixed(3))));
controlla(tagli.every((t) => t.px.w === 400 && t.px.h === 400), 'con ogni proposta la copia resta di 400 × 400 pixel', JSON.stringify(tagli.map((t) => [t.px.w, t.px.h])));
controlla(await pagina.getAttribute('#elenco-forme .forma:has-text("Copertina")', 'aria-checked') === 'true', 'e la forma resta scelta');

// ---------- 3. Girando la foto, le proposte si rifanno ----------
await pagina.click('#elenco-proposte .proposta[data-n="0"]');
await pagina.click('#cmd-ruota-destra');
await pagina.waitForFunction(() => document.querySelectorAll('#elenco-proposte .proposta').length >= 3);
tagli = await tagliDelleProposte();
// Girata a destra, il soggetto passa in basso a destra
const GIRATO = { x0: 1 - SOGGETTO.y1, y0: SOGGETTO.x0, x1: 1 - SOGGETTO.y0, y1: SOGGETTO.x1 };
controlla(tagli.every((t) => contiene(t, GIRATO)), 'girata la foto, le proposte seguono il soggetto', JSON.stringify(tagli.map((t) => [t.x, t.y, t.w, t.h].map((v) => v.toFixed(2)))));
controlla(tagli.every((t) => vicino((t.w * 800) / (t.h * 1200), 1, 0.02)), 'e restano quadrate');
await pagina.click('#cmd-annulla');
await pagina.click('#cmd-proposte');
controlla(await pagina.locator('#proposte').isHidden(), 'un altro clic su «Proposte» le mette via');
await pagina.click('#cmd-proposte');
await pagina.click('#cmd-squadrette');
controlla(await pagina.locator('#proposte').isHidden(), 'mettendo via le squadrette, spariscono anche le proposte');
await pagina.click('#cmd-squadrette');
controlla(await pagina.locator('#proposte').isHidden() && await pagina.getAttribute('#cmd-proposte', 'aria-pressed') === 'false', 'e riprendendo le squadrette restano chiuse');

// ---------- 4. Al suo posto ----------
await pagina.click('#cmd-al-suo-posto');
await pagina.waitForFunction(() => document.getElementById('scheda-al-suo-posto').open);
const tre = await pagina.evaluate(() => ['al-posto-vera', 'al-posto-pagina', 'al-posto-telefono'].map((id) => {
  const c = document.querySelector(`#${id} canvas`);
  return { w: parseFloat(c.style.width), h: parseFloat(c.style.height), frase: document.querySelector(`#${id} figcaption`).textContent };
}));
controlla(tre[0].w === 400 && tre[0].h === 400 && tre[0].frase === 'Alla sua misura, 400 × 400 pixel.', 'alla sua misura: 400 × 400 punti sullo schermo', JSON.stringify(tre[0]));
controlla(tre[1].w === 320 && tre[1].h === 320, 'in una pagina web: larga 320 punti', JSON.stringify(tre[1]));
controlla(tre[2].w === 56 && tre[2].h === 56, 'nell\'elenco di un telefono: alta 56 punti', JSON.stringify(tre[2]));
const soggettoVisto = await pagina.evaluate(() => {
  const c = document.querySelector('#al-posto-pagina canvas');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let diversi = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 214) + Math.abs(d[i + 1] - 200) + Math.abs(d[i + 2] - 170) > 90) diversi++;
  return diversi / (d.length / 4);
});
controlla(soggettoVisto > 0.05, 'la foto mostrata è quella tagliata, con il soggetto dentro', soggettoVisto.toFixed(3));
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-al-suo-posto.png') });
await pagina.keyboard.press('Escape');
controlla(!(await pagina.evaluate(() => document.getElementById('scheda-al-suo-posto').open)) && await pagina.locator('#banco-lavoro').isVisible() && await pagina.locator('#squadre').isVisible(), 'Esc chiude «Al suo posto» e lascia tutto com\'era');
await pagina.click('#cmd-al-suo-posto');
await pagina.mouse.click(5, 5);
controlla(!(await pagina.evaluate(() => document.getElementById('scheda-al-suo-posto').open)), 'anche un clic fuori la chiude');

// Una foto grande, alla sua misura, non sta nello schermo: si riduce e lo dice
await pagina.click('#elenco-forme .forma:has-text("Libera")');
await pagina.click('#cmd-al-suo-posto');
const grande = await pagina.evaluate(() => document.querySelector('#al-posto-vera figcaption').textContent);
controlla(grande.includes('qui ridotta, per stare nello schermo'), 'una foto più grande dello schermo è ridotta, e la scheda lo dice', grande);
await pagina.click('#cmd-chiudi-al-suo-posto');

// ---------- 5. Fine ----------
await pagina.keyboard.press('Escape');
await pagina.keyboard.press('Escape');
if (await pagina.locator('#conferma-lascia').isVisible()) await pagina.click('#conferma-lascia button[value="lascia"]');
controlla(await impronta() === improntaIniziale, 'la foto originale non è cambiata, byte per byte');
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
