// Prova della tappa 18a: il tavolo luminoso, la scelta delle foto migliori e la misura del foglio.
//   node strumenti/prova-collage.mjs
// Usa dieci foto disegnate dal codice nello spazio privato del browser (OPFS):
// fra queste una copia sfocata, una quasi uguale a un'altra e una troppo buia.
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const usciti = [];
await contesto.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === '127.0.0.1') return route.continue();
  usciti.push(u.href);
  return route.abort();
});
await contesto.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Serie', { create: true });
});
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.goto(url);

// ---------- Le foto, disegnate dal codice ----------
await pagina.evaluate(async () => {
  const cartella = await (await navigator.storage.getDirectory()).getDirectoryHandle('Serie', { create: true });
  const W = 1000, H = 750;
  const caso = (seme) => { let s = seme; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };
  // ogni scena ha molti dettagli, così le misure di nitidezza hanno qualcosa da misurare
  const scene = {
    mare(g, r) {
      g.fillStyle = '#7fb6dc'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(300, 200, 60, 0, 7); g.fill();
      g.fillStyle = '#2f6f8f'; g.fillRect(0, 450, W, 300);
      g.strokeStyle = '#ffffff'; g.lineWidth = 3;
      for (let y = 470; y < H; y += 18) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 25) g.lineTo(x, y + Math.sin(x / 30 + y) * 5); g.stroke(); }
      g.fillStyle = '#222'; g.fillRect(620, 300, 8, 150);
      for (let k = 0; k < 40; k++) { g.fillStyle = r() > .5 ? '#fff' : '#123'; g.fillRect(r() * W, 460 + r() * 280, 6, 3); }
    },
    colline(g, r) {
      g.fillStyle = '#a9d0ef'; g.fillRect(0, 0, W, H);
      for (let k = 0; k < 3; k++) {
        g.fillStyle = `hsl(${95 + k * 15}, ${40 + k * 10}%, ${45 - k * 9}%)`;
        g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 20) g.lineTo(x, 380 + k * 90 + Math.sin(x / (90 + k * 30) + k) * 50); g.lineTo(W, H); g.fill();
      }
      for (let k = 0; k < 120; k++) { g.fillStyle = '#2d4a1e'; g.fillRect(r() * W, 450 + r() * 300, 4, 10); }
    },
    citta(g, r) {
      g.fillStyle = '#c9b89a'; g.fillRect(0, 0, W, H);
      for (let k = 0; k < 20; k++) {
        const w = 40 + r() * 60, h = 200 + r() * 450, x = k * 52 - 10;
        g.fillStyle = `hsl(${20 + r() * 30}, 25%, ${25 + r() * 30}%)`; g.fillRect(x, H - h, w, h);
        g.fillStyle = '#ffe6a0';
        for (let y = H - h + 12; y < H - 10; y += 18) for (let xx = x + 6; xx < x + w - 8; xx += 12) if (r() > .45) g.fillRect(xx, y, 5, 8);
      }
    },
    fiori(g, r) {
      g.fillStyle = '#4f7d3a'; g.fillRect(0, 0, W, H);
      for (let k = 0; k < 160; k++) {
        const x = r() * W, y = r() * H, s = 6 + r() * 14;
        g.fillStyle = `hsl(${[0, 45, 300, 330][k % 4]}, 75%, 60%)`;
        for (let p = 0; p < 5; p++) { g.beginPath(); g.arc(x + Math.cos(p * 1.26) * s, y + Math.sin(p * 1.26) * s, s * .7, 0, 7); g.fill(); }
        g.fillStyle = '#f3d34a'; g.beginPath(); g.arc(x, y, s * .45, 0, 7); g.fill();
      }
    },
    tramonto(g, r) {
      const c = g.createLinearGradient(0, 0, 0, H); c.addColorStop(0, '#3d2a5c'); c.addColorStop(.6, '#e0774a'); c.addColorStop(1, '#f3c27a');
      g.fillStyle = c; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(700, 420, 70, 0, 7); g.fill();
      g.fillStyle = '#2a1830';
      for (let k = 0; k < 30; k++) { const x = r() * W; g.fillRect(x, 500 + r() * 60, 3, 250); g.beginPath(); g.arc(x, 500, 25, 0, 7); g.fill(); }
    },
    scacchi(g) {
      for (let y = 0; y < H; y += 50) for (let x = 0; x < W; x += 50) { g.fillStyle = ((x + y) / 50) % 2 ? '#e8d9b5' : '#7a4b2a'; g.fillRect(x, y, 50, 50); }
    },
    strisce(g, r) {
      for (let x = 0; x < W; x += 30) { g.fillStyle = `hsl(${r() * 360}, 60%, 55%)`; g.fillRect(x, 0, 30, H); }
      g.fillStyle = '#fff'; for (let y = 100; y < H; y += 120) g.fillRect(0, y, W, 6);
    },
  };
  const scrivi = async (nome, scena, { seme = 3, sfoca = 0, sposta = 0, scura = false } = {}) => {
    const t = document.createElement('canvas'); t.width = W; t.height = H;
    const g = t.getContext('2d');
    const base = document.createElement('canvas'); base.width = W; base.height = H;
    scene[scena](base.getContext('2d'), caso(seme));
    if (sfoca) g.filter = `blur(${sfoca}px)`;
    g.drawImage(base, sposta, 0);
    g.filter = 'none';
    if (sposta) g.drawImage(base, 0, 0, sposta, H, 0, 0, sposta, H);
    if (scura) { g.fillStyle = 'rgba(0,0,0,.93)'; g.fillRect(0, 0, W, H); }
    const dati = await new Promise((ok) => t.toBlob(ok, 'image/jpeg', .9));
    const f = await (await cartella.getFileHandle(nome, { create: true })).createWritable();
    await f.write(dati); await f.close();
  };
  await scrivi('01 mare.jpg', 'mare');
  await scrivi('02 mare sfocato.jpg', 'mare', { sfoca: 7 });
  await scrivi('03 colline.jpg', 'colline', { seme: 5 });
  await scrivi('04 colline ancora.jpg', 'colline', { seme: 5, sposta: 3 });
  await scrivi('05 citta buia.jpg', 'citta', { seme: 11, scura: true });
  await scrivi('06 citta.jpg', 'citta', { seme: 7 });
  await scrivi('07 fiori.jpg', 'fiori', { seme: 9 });
  await scrivi('08 tramonto.jpg', 'tramonto', { seme: 13 });
  await scrivi('09 scacchi.jpg', 'scacchi');
  await scrivi('10 strisce.jpg', 'strisce', { seme: 17 });
});

const impronte = () => pagina.evaluate(async () => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Serie');
  const out = {};
  for await (const [nome, h] of d.entries()) {
    if (h.kind !== 'file') continue;
    const b = await (await h.getFile()).arrayBuffer();
    out[nome] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  return out;
});
const originali = await impronte();

// Quello che si vede sul tavolo luminoso
const leggi = () => pagina.evaluate(() => {
  const nomi = [...document.querySelectorAll('.telaietto')].map((b) => b.getAttribute('aria-label').replace(/^Tieni fuori /, ''));
  const scelte = [...document.querySelectorAll('#scelte-collage li')].map((li) => nomi[Number(li.dataset.i)]);
  const f = document.getElementById('foglio-collage').getBoundingClientRect();
  return {
    scelte,
    quante: Number(document.getElementById('quante-collage').textContent),
    spunte: document.querySelectorAll('.telaietto.tenuta').length,
    nota: document.getElementById('nota-collage').textContent,
    misura: document.getElementById('misura-foglio-collage').textContent,
    forma: f.width / f.height,
    meno: document.getElementById('cmd-meno-foto').disabled,
    piu: document.getElementById('cmd-piu-foto').disabled,
  };
});
const scegliMisura = async (valore) => {
  await pagina.selectOption('#misura-collage', valore);
  await pagina.waitForTimeout(50);
};

// ---------- 1. Sul tavolo compare «Fai un collage» ----------
controlla(await pagina.locator('#cmd-collage').isHidden(), 'col tavolo vuoto il comando del collage non c\'è');
await pagina.click('#cmd-apri-grande');
await pagina.waitForSelector('.miniatura[data-indice="9"]', { state: 'attached' });
controlla(await pagina.locator('#cmd-collage').isVisible(), 'con il provino aperto compare «Fai un collage»');

// ---------- 2. Il tavolo luminoso ----------
await pagina.click('#cmd-collage');
await pagina.waitForFunction(() => !document.getElementById('luminoso').hidden);
const entrata = await pagina.evaluate(() => ({
  classe: document.body.classList.contains('luminoso'),
  tavolo: getComputedStyle(document.getElementById('tavolo')).visibility,
  inerte: document.getElementById('tavolo').inert,
  sotto: document.getElementById('luminoso-sotto').textContent,
  serie: document.getElementById('conta-serie').textContent,
  telaietti: document.querySelectorAll('.telaietto').length,
  fuoco: document.activeElement.id,
  titolo: document.title,
}));
controlla(entrata.classe && entrata.tavolo === 'hidden' && entrata.inerte, 'il tavolo luminoso copre il tavolo, che resta fermo sotto');
controlla(entrata.sotto === 'Collage dalla cartella «Serie»', 'il sottotitolo dice da dove vengono le foto', entrata.sotto);
controlla(entrata.serie === '10 foto' && entrata.telaietti === 10, 'la serie ha dieci diapositive', entrata.serie);
controlla(entrata.fuoco === 'cmd-esci-luminoso', 'il fuoco va su «torna al tavolo»');
controlla(entrata.titolo === 'Tavolo luminoso · Menabò', 'il titolo della pagina cambia', entrata.titolo);

await pagina.waitForFunction(() => document.querySelector('#diario li').classList.contains('fatto'), null, { timeout: 30000 });
let v = await leggi();
const fasi = await pagina.$$eval('#diario li', (l) => l.map((li) => li.className));
controlla(fasi[0] === 'fatto' && fasi.slice(1).every((c) => c === ''), 'il diario segna la prima fase come fatta, e nessun\'altra in corso', fasi.join(','));
controlla(await pagina.$$eval('.telaietto img', (l) => l.filter((i) => i.complete && i.naturalWidth > 0).length) === 10, 'ogni diapositiva mostra la sua foto');

// ---------- 3. La scelta delle migliori ----------
// Lo schermo della prova è 1280 × 800: un foglio piccolo, quindi cinque foto
const misuraSchermo = await pagina.$eval('#misura-collage', (s) => s.value);
controlla(misuraSchermo === '1280x800', 'si parte dalla misura di questo schermo', misuraSchermo);
controlla(v.quante === 5 && v.scelte.length === 5 && v.spunte === 5, 'per lo schermo Menabò sceglie cinque foto', `${v.quante}`);
controlla(!v.scelte.includes('02 mare sfocato.jpg'), 'la foto sfocata resta fuori', v.scelte.join(', '));
controlla(!(v.scelte.includes('03 colline.jpg') && v.scelte.includes('04 colline ancora.jpg')), 'di due foto quasi uguali ne entra una sola');
controlla(!v.scelte.includes('05 citta buia.jpg'), 'la foto troppo buia resta fuori');
controlla(/^Menabò ne ha scelte 5 su 10\./.test(v.nota), 'la nota dice quante ne ha scelte', v.nota);

// La sfocata, anche con più foto, perde contro la nitida: con 8 foto la nitida c'è e la sfocata no
await pagina.click('#cmd-piu-foto');
await pagina.click('#cmd-piu-foto');
await pagina.click('#cmd-piu-foto');
v = await leggi();
controlla(v.quante === 8, '«Più foto» ne aggiunge una alla volta', `${v.quante}`);
controlla(v.scelte.includes('01 mare.jpg') && !v.scelte.includes('02 mare sfocato.jpg'), 'fra la nitida e la sfocata entra la nitida', v.scelte.join(', '));
controlla(!(v.scelte.includes('03 colline.jpg') && v.scelte.includes('04 colline ancora.jpg')), 'le quasi uguali restano escluse finché ci sono altre foto');
for (let k = 0; k < 6; k++) if (!(await leggi()).meno) await pagina.click('#cmd-meno-foto');
v = await leggi();
controlla(v.quante === 2 && v.meno, '«Meno foto» scende fino a due, poi si ferma', `${v.quante}`);
for (let k = 0; k < 12; k++) if (!(await leggi()).piu) await pagina.click('#cmd-piu-foto');
v = await leggi();
controlla(v.quante === 10 && v.piu, '«Più foto» sale fino a tutte quelle che ci sono', `${v.quante}`);

// ---------- 4. Tenere fuori una foto con un clic ----------
await pagina.click('.telaietto[aria-label="Tieni fuori 01 mare.jpg"]');
v = await leggi();
const premuto = await pagina.getAttribute('.telaietto[aria-label="Tieni fuori 01 mare.jpg"]', 'aria-pressed');
controlla(premuto === 'true' && !v.scelte.includes('01 mare.jpg'), 'un clic tiene fuori una diapositiva');
controlla(v.quante === 9 && /su 9\./.test(v.nota), 'e le foto disponibili scendono', v.nota);
const annunciata = await pagina.textContent('#annuncio');
controlla(annunciata === '01 mare.jpg resta fuori dal collage.', 'chi usa un lettore di schermo lo sente', annunciata);
await pagina.click('.telaietto[aria-label="Tieni fuori 01 mare.jpg"]');
v = await leggi();
controlla(v.scelte.includes('01 mare.jpg'), 'un altro clic la rimette');

// ---------- 5. Le misure ----------
const gruppi = await pagina.$$eval('#misura-collage optgroup', (l) => l.map((g) => `${g.label}:${g.children.length}`));
controlla(gruppi.join(' | ') === 'Per lo schermo:3 | Per stampare:10 | Per il web:3 | Altro:1', 'le misure sono divise per uso', gruppi.join(' | '));
await pagina.click('#cmd-meno-foto'); // da 9 a 8: chi ha deciso il numero lo tiene anche cambiando misura
await scegliMisura('3840x2160');
v = await leggi();
controlla(v.quante === 8, 'il numero scelto a mano resta anche cambiando misura', `${v.quante}`);
controlla(v.misura === '3840 × 2160 pixel' && Math.abs(v.forma - 16 / 9) < 0.02, 'il foglio prende la forma della misura', `${v.misura}, ${v.forma.toFixed(3)}`);
await scegliMisura('2480x3508');
v = await leggi();
controlla(Math.abs(v.forma - 2480 / 3508) < 0.02, 'l\'A4 verticale è un foglio in piedi', v.forma.toFixed(3));
await scegliMisura('libera');
controlla(await pagina.locator('#misura-libera').isVisible(), '«Libera» mostra larghezza e altezza');
await pagina.fill('#libera-w', '900');
await pagina.fill('#libera-h', '50');
await pagina.press('#libera-h', 'Tab');
v = await leggi();
controlla(v.misura === '900 × 200 pixel', 'una misura troppo piccola si allarga al minimo', v.misura);

// ---------- 6. Il numero automatico segue la misura ----------
await pagina.click('#cmd-esci-luminoso');
await pagina.waitForFunction(() => document.getElementById('luminoso').hidden);
const uscita = await pagina.evaluate(() => ({
  classe: document.body.classList.contains('luminoso'),
  tavolo: getComputedStyle(document.getElementById('tavolo')).visibility,
  inerte: document.getElementById('tavolo').inert,
  provino: !document.getElementById('provino-zona').hidden,
  fuoco: document.activeElement.id,
  titolo: document.title,
  immagini: document.querySelectorAll('#telaietti img, #scelte-collage img').length,
}));
controlla(!uscita.classe && uscita.tavolo === 'visible' && !uscita.inerte && uscita.provino, '«torna al tavolo» riporta il tavolo com\'era');
controlla(uscita.fuoco === 'cmd-collage', 'e il fuoco torna su «Fai un collage»', uscita.fuoco);
controlla(uscita.titolo === 'Serie · Menabò', 'il titolo torna quello di prima', uscita.titolo);
controlla(uscita.immagini === 0, 'le miniature del tavolo luminoso vengono lasciate andare');

await pagina.click('#cmd-collage');
await pagina.waitForFunction(() => document.querySelector('#diario li').classList.contains('fatto'), null, { timeout: 30000 });
await scegliMisura('1920x1080');
v = await leggi();
controlla(v.quante === 6, 'per 1920 × 1080 Menabò sceglie sei foto', `${v.quante}`);
await scegliMisura('3508x4961');
v = await leggi();
controlla(v.quante === 9, 'per un A3 sceglie il massimo automatico, nove', `${v.quante}`);
const conDoppia = v.scelte.includes('03 colline.jpg') && v.scelte.includes('04 colline ancora.jpg');
controlla(conDoppia, 'se mancano foto diverse, rientra anche una quasi uguale', v.scelte.join(', '));

// ---------- 7. I tasti del tavolo non agiscono di nascosto ----------
const muroPrima = await pagina.textContent('#nota-muro');
await pagina.keyboard.press('p');
const muroDopo = await pagina.textContent('#nota-muro');
controlla(muroDopo === muroPrima, 'premere P sul tavolo luminoso non tocca i progetti', `${muroPrima} → ${muroDopo}`);
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('luminoso').hidden);
controlla(await pagina.evaluate(() => document.activeElement.id) === 'cmd-collage', 'Esc riporta al tavolo');

// ---------- 8. Dal foglio di un progetto ----------
await pagina.click('#cmd-nuovo-progetto');
await pagina.fill('#progetto-nome', 'Episodio uno');
await pagina.click('#modulo-progetto button[value="fatto"]');
await pagina.waitForFunction(() => document.querySelectorAll('#fogli .foglio').length === 1);
await pagina.click('.miniatura[data-indice="0"]');
await pagina.keyboard.press('p');
await pagina.click('#fogli .collage-foglio');
const muro = await pagina.textContent('#nota-muro');
controlla(await pagina.locator('#luminoso').isHidden() && /almeno due foto/.test(muro), 'con una foto sola il progetto dice che ne servono due', muro);
await pagina.click('.miniatura[data-indice="6"]');
await pagina.keyboard.press('p');
await pagina.click('.miniatura[data-indice="7"]');
await pagina.keyboard.press('p');
await pagina.click('#fogli .collage-foglio');
await pagina.waitForFunction(() => !document.getElementById('luminoso').hidden);
const progetto = await pagina.evaluate(() => ({
  sotto: document.getElementById('luminoso-sotto').textContent,
  serie: document.getElementById('conta-serie').textContent,
}));
controlla(progetto.sotto === 'Collage del progetto «Episodio uno»' && progetto.serie === '3 foto', 'dal foglio del progetto «Collage» apre le sue foto', `${progetto.sotto}, ${progetto.serie}`);
await pagina.waitForFunction(() => document.querySelector('#diario li').classList.contains('fatto'), null, { timeout: 30000 });
v = await leggi();
controlla(v.quante === 3, 'con tre foto ne usa tre', `${v.quante}`);
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('luminoso').hidden);
const fuocoProgetto = await pagina.evaluate(() => document.activeElement.className);
controlla(fuocoProgetto === 'collage-foglio', 'uscendo il fuoco torna su «Collage»', fuocoProgetto);

// ---------- 9. Gli originali ----------
const dopo = await impronte();
controlla(JSON.stringify(dopo) === JSON.stringify(originali), 'nessun file originale è cambiato, e nessun file nuovo');
controlla(!errori.length, 'nessun errore nella console', errori.join(' | '));
controlla(!usciti.length, 'nessuna richiesta fuori dal computer', usciti.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli falliti.` : '\nTutto a posto.');
process.exit(falliti ? 1 : 0);
