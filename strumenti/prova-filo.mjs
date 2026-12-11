// Prova della tappa 3: il filo, il cartellino, ingrandire, schermo intero.
//   node strumenti/prova-filo.mjs [cartella-per-le-foto]
// Usa una cartella di mille immagini generate, più una molto grande (4000 × 3000)
// e una rovinata, nello spazio privato del browser (OPFS).
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { servi } from './servi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const cartellaFoto = process.argv[2];
if (cartellaFoto) mkdirSync(cartellaFoto, { recursive: true });

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const QUANTE = 1000;
const { server, url } = await servi();
const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] });
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1 });
const usciti = [];
await contesto.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === '127.0.0.1') return route.continue();
  usciti.push(u.href);
  return route.abort();
});
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Mille');
  window.__indirizziVivi = 0;
  const crea = URL.createObjectURL.bind(URL);
  const revoca = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (o) => { window.__indirizziVivi++; return crea(o); };
  URL.revokeObjectURL = (u) => { window.__indirizziVivi--; return revoca(u); };
});
await pagina.goto(url);

// La cartella di prova: "img 0000 enorme.jpg", poi "img 0001.jpg" ... "img 1000.jpg", con la 0002 rovinata
const inizioGenera = Date.now();
await pagina.evaluate(async (quante) => {
  const radice = await navigator.storage.getDirectory();
  const cartella = await radice.getDirectoryHandle('Mille', { create: true });
  const scrivi = async (nome, dati) => {
    const f = await cartella.getFileHandle(nome, { create: true });
    const w = await f.createWritable();
    await w.write(dati);
    await w.close();
  };
  const tela = document.createElement('canvas');
  const g = tela.getContext('2d');
  const disegna = (w, h, tinta, scritta) => {
    tela.width = w; tela.height = h;
    g.fillStyle = `hsl(${tinta}, 70%, 50%)`;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.font = `${Math.round(h / 4)}px sans-serif`;
    g.fillText(scritta, w / 10, h * 0.6);
    // Una griglia sottile, per vedere bene la foto ingrandita
    g.strokeStyle = 'rgba(0,0,0,.35)';
    for (let x = 0; x < w; x += w / 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    return new Promise((ok) => tela.toBlob(ok, 'image/jpeg', 0.8));
  };
  await scrivi('img 0000 enorme.jpg', await disegna(4000, 3000, 200, 'enorme'));
  for (let i = 1; i <= quante; i++) {
    const nome = `img ${String(i).padStart(4, '0')}.jpg`;
    if (i === 2) { await scrivi(nome, new Uint8Array([0xff, 0xd8, 1, 2, 3])); continue; }
    await scrivi(nome, await disegna(320, 240, (i * 47) % 360, String(i)));
  }
}, QUANTE);
console.log(`(cartella di prova pronta in ${((Date.now() - inizioGenera) / 1000).toFixed(1)} s)`);

const nomeFoto = () => pagina.evaluate(() => document.getElementById('foto').dataset.nome || document.getElementById('cartolina-nome').textContent);
const attendiFoto = (nome) => pagina.waitForFunction((n) => {
  const f = document.getElementById('foto');
  const c = document.getElementById('cartolina');
  return (!f.hidden && f.dataset.nome === n && f.complete && f.naturalWidth > 0) || (!c.hidden && c.textContent.includes(n));
}, nome, { timeout: 10000 });
const scala = () => pagina.evaluate(() => Number(document.getElementById('foto').dataset.scala));
const posizione = () => pagina.evaluate(() => {
  const r = document.getElementById('foto').getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
});
const filoRitirato = () => pagina.evaluate(() => document.getElementById('filo-foto').classList.contains('ritirato'));
const appese = () => pagina.evaluate(() => document.querySelectorAll('.miniatura').length);

// 1. Mille immagini: la prima compare subito
let t0 = Date.now();
await pagina.click('#cmd-apri-grande');
await attendiFoto('img 0000 enorme.jpg');
const tempoApertura = Date.now() - t0;
controlla(tempoApertura < 3000, 'con mille immagini la prima foto, enorme, compare subito', `${tempoApertura} ms`);

// 2. Il filo compare in basso solo quando il mouse si avvicina
controlla(await filoRitirato(), 'all\'inizio il filo è ritirato: solo la foto');
await pagina.mouse.move(640, 790);
await pagina.waitForTimeout(400);
controlla(!(await filoRitirato()), 'avvicinando il mouse al bordo in basso il filo compare');
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura img').length >= 12, null, { timeout: 15000 });
controlla(true, 'le miniature visibili si preparano');
const quanteAppese = await appese();
controlla(quanteAppese <= 40, 'nella pagina ci sono solo le miniature visibili, non mille', `${quanteAppese}`);
controlla(await pagina.locator('#contatore').textContent() === '1 di 1001', 'il filo dice a che punto sei', await pagina.locator('#contatore').textContent());
await pagina.waitForFunction(() => document.querySelector('.miniatura[data-indice="2"] .vuota')?.textContent === '?', null, { timeout: 10000 });
controlla(true, 'la miniatura di un file rovinato è una carta con un punto di domanda');

// La miniatura ha il colore giusto: la 0001 è arancione-rossa (tinta 47)
const coloreMiniatura = await pagina.evaluate(async () => {
  const img = document.querySelector('.miniatura[data-indice="1"] img');
  await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  return { colore: [...g.getImageData(5, c.height - 5, 1, 1).data].slice(0, 3), altezza: img.naturalHeight };
});
controlla(Math.abs(coloreMiniatura.colore[0] - 217) < 25 && Math.abs(coloreMiniatura.colore[1] - 179) < 25, 'la miniatura mostra la sua immagine', coloreMiniatura.colore.join(','));
controlla(coloreMiniatura.altezza === 160, 'la miniatura è piccola: 160 pixel di altezza', `${coloreMiniatura.altezza}`);
await pagina.hover('.miniatura[data-indice="5"]');
controlla((await pagina.locator('#etichetta').textContent()) === 'img 0005.jpg', 'passando sopra una miniatura compare il nome del file');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-filo.png') });

// 3. Un clic su una miniatura apre quella foto
await pagina.click('.miniatura[data-indice="5"]');
await attendiFoto('img 0005.jpg');
controlla(true, 'un clic sulla miniatura apre la sua foto');
controlla(await pagina.getAttribute('.miniatura[data-indice="5"]', 'aria-selected') === 'true', 'la miniatura della foto aperta è sotto la luce rossa');
controlla(await pagina.locator('#contatore').textContent() === '6 di 1001', 'il contatore segue', await pagina.locator('#contatore').textContent());

// 4. Allontanando il mouse il filo si ritira
await pagina.mouse.move(640, 300);
await pagina.waitForTimeout(800);
controlla(await filoRitirato(), 'allontanando il mouse il filo si ritira');

// 5. Fine: l'ultima foto, e il filo scorre fino a lei
await pagina.keyboard.press('End');
await attendiFoto('img 1000.jpg');
await pagina.mouse.move(640, 790);
await pagina.waitForTimeout(400);
const finale = await pagina.evaluate(() => {
  const s = document.getElementById('scorrimento');
  return { fine: s.scrollLeft + s.clientWidth >= s.scrollWidth - 2, appesa: !!document.querySelector('.miniatura[data-indice="1000"][aria-selected="true"]') };
});
controlla(finale.fine && finale.appesa, 'con Fine il filo scorre fino all\'ultima miniatura');
controlla(await pagina.locator('#contatore').textContent() === '1001 di 1001', 'e il contatore dice l\'ultima', await pagina.locator('#contatore').textContent());

// 6. Scorrere tutto il filo: ogni fotogramma resta breve, e la pagina leggera
const fotogrammi = await pagina.evaluate(async () => {
  const s = document.getElementById('scorrimento');
  const durate = [];
  let prima = performance.now();
  for (let x = s.scrollWidth; x >= 0; x -= 600) {
    s.scrollLeft = x;
    await new Promise((ok) => requestAnimationFrame(ok));
    const ora = performance.now();
    durate.push(ora - prima);
    prima = ora;
  }
  durate.sort((a, b) => a - b);
  return { medio: durate.reduce((a, b) => a + b, 0) / durate.length, lento: durate[Math.floor(durate.length * 0.95)], passi: durate.length };
});
controlla(fotogrammi.medio < 34 && fotogrammi.lento < 60, 'il filo si scorre tutto senza intoppi',
  `${fotogrammi.passi} passi, fotogramma medio ${fotogrammi.medio.toFixed(0)} ms, i più lenti ${fotogrammi.lento.toFixed(0)} ms`);
await pagina.waitForTimeout(1500);
const memoria = await pagina.evaluate(() => ({
  appese: document.querySelectorAll('.miniatura').length,
  indirizzi: window.__indirizziVivi - document.querySelectorAll('.miniatura img').length - 1,
  heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1,
}));
controlla(memoria.appese <= 40, 'dopo lo scorrimento restano poche miniature nella pagina', `${memoria.appese}`);
controlla(memoria.indirizzi <= 3, 'e al massimo tre foto grandi pronte', `${memoria.indirizzi}`);
controlla(memoria.heap > 0 && memoria.heap < 150, 'la memoria usata resta contenuta', `${memoria.heap} MB`);

// 7. Le frecce rispondono subito
await pagina.keyboard.press('Home');
await attendiFoto('img 0000 enorme.jpg');
await pagina.keyboard.press('ArrowRight');
await attendiFoto('img 0001.jpg');
t0 = Date.now();
for (let i = 2; i <= 21; i++) {
  await pagina.keyboard.press('ArrowRight');
  await attendiFoto(`img ${String(i).padStart(4, '0')}.jpg`);
}
const medio = (Date.now() - t0) / 20;
controlla(medio < 150, 'passare alla foto successiva è rapido', `${medio.toFixed(0)} ms in media`);

// 8. Il cartellino
await pagina.mouse.move(640, 400);
await pagina.waitForTimeout(100);
await pagina.mouse.move(650, 410);
const cartellino = pagina.locator('#cartellino-info');
controlla(await cartellino.isVisible(), 'passando sulla foto compare il cartellino');
const testoCartellino = (await cartellino.textContent()).replace(/\s+/g, ' ').trim();
controlla(testoCartellino.startsWith('img 0021.jpg') && testoCartellino.includes('JPG') && testoCartellino.includes('320 × 240 pixel')
  && /\d+ KB/.test(testoCartellino) && /\d{4}/.test(testoCartellino), 'il cartellino dice nome, formato, misure, peso e data', testoCartellino);
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-cartellino.png') });
await pagina.mouse.move(5, 400);
controlla(await cartellino.isHidden(), 'lasciando la foto il cartellino sparisce');

// 9. Ingrandire la foto enorme
await pagina.keyboard.press('Home');
await attendiFoto('img 0000 enorme.jpg');
const adatta = Math.min((1280 - 32) / 4000, (800 - 32) / 3000);
controlla(Math.abs(await scala() - adatta) < 1e-3, 'la foto enorme è adattata alla finestra', `${(await scala()).toFixed(3)}`);
await pagina.mouse.move(640, 400);
await pagina.hover('#cmd-lente');
controlla((await pagina.locator('#etichetta').textContent()) === 'Misura vera+', 'il contafili si chiama "Misura vera", con il tasto +');
await pagina.keyboard.press('+');
controlla(Math.abs(await scala() - adatta * 1.25) < 1e-3, 'il tasto + ingrandisce');
await pagina.keyboard.press('-');
controlla(Math.abs(await scala() - adatta) < 1e-3, 'il tasto - rimpicciolisce');
await pagina.keyboard.press('-');
controlla(Math.abs(await scala() - adatta) < 1e-3, 'non si va sotto la misura adattata');
await pagina.click('#cmd-lente');
controlla(Math.abs(await scala() - 1) < 1e-3, 'il contafili mostra la misura vera');
controlla((await pagina.locator('#etichetta').textContent()) === 'Adatta alla finestra0', 'e poi si chiama "Adatta alla finestra", con il tasto 0');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '3-misura-vera.png') });

// Trascinare
let p0 = await posizione();
await pagina.mouse.move(640, 400);
await pagina.mouse.down();
await pagina.mouse.move(340, 200, { steps: 5 });
await pagina.mouse.up();
let p1 = await posizione();
controlla(Math.abs(p1.x - p0.x + 300) < 2 && Math.abs(p1.y - p0.y + 200) < 2, 'trascinando, la foto ingrandita si sposta', `${Math.round(p1.x - p0.x)}, ${Math.round(p1.y - p0.y)}`);
await pagina.mouse.move(640, 400);
await pagina.mouse.down();
await pagina.mouse.move(640 + 9000, 400 + 9000, { steps: 3 });
await pagina.mouse.up();
p1 = await posizione();
controlla(Math.abs(p1.x) < 1 && Math.abs(p1.y) < 1, 'trascinando troppo, la foto si ferma al suo bordo', `${Math.round(p1.x)}, ${Math.round(p1.y)}`);
await pagina.keyboard.press('0');
controlla(Math.abs(await scala() - adatta) < 1e-3, 'il tasto 0 la riporta adattata');

// La rotella ingrandisce intorno al puntatore: il punto sotto il mouse resta fermo
p0 = await posizione();
const punto = { x: 500, y: 300 };
const suFoto = (p, s) => ({ u: (punto.x - p.x) / s, v: (punto.y - p.y) / s });
const prima = suFoto(p0, await scala());
await pagina.mouse.move(punto.x, punto.y);
await pagina.mouse.wheel(0, -400);
await pagina.waitForTimeout(400);
const s2 = await scala();
const dopo = suFoto(await posizione(), s2);
controlla(s2 > adatta * 1.2, 'la rotella ingrandisce', `${(s2 / adatta).toFixed(2)} volte`);
controlla(Math.abs(prima.u - dopo.u) < 3 && Math.abs(prima.v - dopo.v) < 3, 'il punto sotto il mouse resta fermo', `${prima.u.toFixed(0)},${prima.v.toFixed(0)} e ${dopo.u.toFixed(0)},${dopo.v.toFixed(0)}`);

// Doppio clic
await pagina.keyboard.press('0');
await pagina.mouse.dblclick(640, 400);
controlla(Math.abs(await scala() - 1) < 1e-3, 'il doppio clic mostra la misura vera');
await pagina.mouse.dblclick(640, 400);
controlla(Math.abs(await scala() - adatta) < 1e-3, 'un altro doppio clic torna a vedere tutto');

// Passando a un'altra foto si riparte adattati
await pagina.keyboard.press('+');
await pagina.keyboard.press('ArrowRight');
await attendiFoto('img 0001.jpg');
const adattaPiccola = Math.min((1280 - 32) / 320, (800 - 32) / 240);
controlla(Math.abs(await scala() - adattaPiccola) < 1e-3, 'la foto successiva parte adattata alla finestra');

// 10. Schermo intero
await pagina.mouse.move(640, 300);
await pagina.click('#cmd-schermo');
await pagina.waitForTimeout(300);
controlla(await pagina.evaluate(() => !!document.fullscreenElement), 'l\'ingranditore apre lo schermo intero');
controlla(await pagina.getAttribute('#cmd-schermo', 'aria-label') === 'Esci dallo schermo intero', 'e poi si chiama "Esci dallo schermo intero"');
await pagina.click('#cmd-schermo');
await pagina.waitForTimeout(300);
controlla(await pagina.evaluate(() => !document.fullscreenElement), 'un altro clic esce dallo schermo intero');

// 11. Tastiera: dal filo con Tab, e Invio apre
await pagina.mouse.move(640, 300);
await pagina.locator('.miniatura[aria-selected="true"]').focus();
await pagina.waitForTimeout(500); // il filo compare con un breve movimento
controlla(!(await pagina.evaluate(() => getComputedStyle(document.getElementById('filo-foto')).opacity === '0')), 'con la tastiera sul filo, il filo resta visibile');
await pagina.keyboard.press('ArrowRight');
await attendiFoto('img 0002.jpg');
controlla(await pagina.evaluate(() => document.activeElement?.dataset.indice === '2'), 'le frecce spostano anche la luce sul filo');

// 12. Testo più grande: le miniature crescono con il resto
const passoPrima = await pagina.evaluate(() => document.querySelector('.miniatura[data-indice="3"]').offsetLeft - document.querySelector('.miniatura[data-indice="2"]').offsetLeft);
await pagina.click('#cmd-testo');
await pagina.waitForTimeout(200);
const passoDopo = await pagina.evaluate(() => document.querySelector('.miniatura[data-indice="3"]').offsetLeft - document.querySelector('.miniatura[data-indice="2"]').offsetLeft);
controlla(passoDopo > passoPrima * 1.2, 'con il testo più grande crescono anche le miniature', `${passoPrima} → ${passoDopo}`);
await pagina.click('#cmd-testo');

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
