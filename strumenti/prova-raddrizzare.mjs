// Prova della tappa 7: raddrizzare di pochi gradi, con la griglia e il taglio dei bordi (decisione D9).
//   node strumenti/prova-raddrizzare.mjs [cartella-per-le-foto]
// La misura giusta del taglio la prova la calcola per conto suo, cercandola per tentativi
// (non con la formula dell'app). Il verso si controlla con una linea orizzontale:
// raddrizzando "a destra" (senso orario) la sua estremità destra scende.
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

// Il fattore di taglio cercato per tentativi: il più grande k per cui i quattro angoli
// del rettangolo k·w × k·h, centrato, stanno dentro la foto girata di "gradi"
function tagliaPerTentativi(w, h, gradi) {
  const a = gradi * Math.PI / 180;
  const dentro = (k) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([sx, sy]) => {
    const x = sx * k * w / 2, y = sy * k * h / 2;
    const u = x * Math.cos(-a) - y * Math.sin(-a), v = x * Math.sin(-a) + y * Math.cos(-a);
    return Math.abs(u) <= w / 2 + 1e-9 && Math.abs(v) <= h / 2 + 1e-9;
  });
  let basso = 0, alto = 1;
  for (let i = 0; i < 60; i++) { const m = (basso + alto) / 2; if (dentro(m)) basso = m; else alto = m; }
  return basso;
}
const attese = (w, h, gradi) => {
  if (!gradi) return { w, h };
  const k = tagliaPerTentativi(w, h, gradi);
  return { w: Math.floor(w * k) - 1, h: Math.floor(h * k) - 1 };
};

const { server, url } = await servi();
const browser = await chromium.launch();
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
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Storte');
});
await pagina.goto(url);

// "a orizzonte.png": 1200 × 600, bianca con una linea nera orizzontale al centro e i bordi colorati
await pagina.evaluate(async () => {
  const cartella = await (await navigator.storage.getDirectory()).getDirectoryHandle('Storte', { create: true });
  const tela = document.createElement('canvas');
  tela.width = 1200; tela.height = 600;
  const g = tela.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 600);
  g.fillStyle = '#c33'; g.fillRect(0, 0, 1200, 40); g.fillRect(0, 560, 1200, 40);
  g.fillStyle = '#000'; g.fillRect(0, 297, 1200, 6);
  const blob = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
  const w = await (await cartella.getFileHandle('a orizzonte.png', { create: true })).createWritable();
  await w.write(blob); await w.close();
});
const impronta = () => pagina.evaluate(async () => {
  const f = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Storte')).getFileHandle('a orizzonte.png');
  const h = await crypto.subtle.digest('SHA-256', await (await f.getFile()).arrayBuffer());
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
});
const improntaIniziale = await impronta();

await pagina.click('#cmd-apri-grande');
await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
await pagina.keyboard.press('Enter'); // dal provino alla camera oscura
await pagina.waitForFunction(() => document.getElementById('foto').complete && document.getElementById('foto').dataset.nome === 'a orizzonte.png');
await pagina.mouse.move(640, 300);
await pagina.click('#cmd-sistema');

const statoDopo = () => pagina.evaluate(() => {
  const t = document.getElementById('dopo');
  const g = t.getContext('2d');
  const alfa = (x, y) => g.getImageData(x, y, 1, 1).data[3];
  // Dove sta la linea nera in una colonna: la riga con il pixel più scuro, lontano dai bordi rossi
  const rigaScura = (fx) => {
    const x = Math.floor(t.width * fx);
    const col = g.getImageData(x, 0, 1, t.height).data;
    let migliore = -1, buio = 999;
    for (let y = 0; y < t.height; y++) { const v = col[y * 4] + col[y * 4 + 1] + col[y * 4 + 2]; if (v < buio) { buio = v; migliore = y; } }
    return migliore / t.height;
  };
  return {
    gradi: Number(t.dataset.gradi), w: Number(t.dataset.larghezzaFinale), h: Number(t.dataset.altezzaFinale),
    lati: [t.width, t.height],
    angoliPieni: [alfa(0, 0), alfa(t.width - 1, 0), alfa(t.width - 1, t.height - 1), alfa(0, t.height - 1)].every((a) => a === 255),
    sinistra: rigaScura(0.15), destra: rigaScura(0.85),
    detti: document.getElementById('gradi-detti').textContent,
    righello: Number(document.getElementById('gradi').value),
    avviso: document.getElementById('avviso-taglio').hidden ? '' : document.getElementById('avviso-taglio').textContent,
  };
});
const muoviRighello = (valore, lascia = true) => pagina.evaluate(({ valore, lascia }) => {
  const r = document.getElementById('gradi');
  r.value = valore;
  r.dispatchEvent(new Event('input', { bubbles: true }));
  if (lascia) r.dispatchEvent(new Event('change', { bubbles: true }));
}, { valore, lascia });
const pausa = () => pagina.waitForTimeout(80);

// 1. La livella apre il righello e la griglia
await pagina.hover('#cmd-raddrizza');
controlla(await pagina.locator('#etichetta').textContent() === 'Raddrizza', 'c\'è la livella, "Raddrizza"');
await pagina.click('#cmd-raddrizza');
controlla(await pagina.locator('#righello').isVisible() && await pagina.locator('#griglia').isVisible(), 'la livella apre il righello e una griglia sottile sul dopo');
controlla(await pagina.evaluate(() => document.activeElement?.id === 'gradi'), 'il righello è pronto per la tastiera');
let s = await statoDopo();
controlla(s.detti === 'Diritta' && s.avviso === '', 'all\'inizio la foto è "Diritta", senza avvisi');

// 2. Con la tastiera, un decimo di grado alla volta
await pagina.keyboard.press('ArrowRight');
await pausa();
s = await statoDopo();
controlla(s.gradi === 0.1 && s.detti === '0,1 gradi a destra', 'la freccia sul righello raddrizza di un decimo di grado', s.detti);
await pagina.keyboard.press('Control+z');
await pausa();
s = await statoDopo();
controlla(s.gradi === 0 && s.righello === 0, 'annullare riporta anche il righello a zero');

// 3. Mentre si muove il righello si vede l'anteprima, ma la storia cambia solo lasciandolo
await muoviRighello(3, false);
await pausa();
s = await statoDopo();
controlla(s.gradi === 3 && await pagina.locator('#cmd-annulla').isDisabled(), 'mentre muovi il righello vedi il risultato, senza ancora un passo da annullare');
await muoviRighello(5);
await pausa();
s = await statoDopo();
controlla(s.gradi === 5 && !(await pagina.locator('#cmd-annulla').isDisabled()), 'lasciando il righello l\'angolo diventa un passo');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-raddrizza.png') });
const posti = await pagina.evaluate(() => {
  const r = (q) => document.querySelector(q).getBoundingClientRect();
  return { tela: r('#dopo'), cornice: document.getElementById('dopo').closest('.cornice').getBoundingClientRect(), avviso: r('#avviso-taglio'), righello: r('#righello') };
});
controlla(posti.tela.width >= posti.cornice.width * 0.95 || posti.tela.height >= posti.cornice.height * 0.95, 'il "dopo" riempie il suo spazio, non si rimpicciolisce', `${Math.round(posti.tela.width)} su ${Math.round(posti.cornice.width)}`);
controlla(posti.avviso.bottom <= posti.righello.top && posti.tela.bottom <= posti.avviso.top, 'avviso, foto e righello non si sovrappongono');

// 4. Il taglio: misura giusta, proporzioni, nessun angolo vuoto, avviso
let a = attese(1200, 600, 5);
controlla(s.w === a.w && s.h === a.h, `a 5 gradi la foto diventa ${a.w} × ${a.h}, come calcolato per tentativi`, `${s.w} × ${s.h}`);
controlla(Math.abs(s.w / s.h - 2) < 0.01, 'le proporzioni restano quelle della foto', (s.w / s.h).toFixed(3));
controlla(s.angoliPieni, 'nessun angolo vuoto: i quattro angoli sono pieni');
controlla(s.avviso.includes('angoli vuoti') && s.avviso.includes(`${a.w.toLocaleString('it')} × ${a.h} pixel`), 'l\'avviso dice che i bordi si tagliano e la misura nuova', s.avviso);
controlla(s.destra > s.sinistra + 0.03, 'raddrizzando a destra la linea scende verso destra (senso orario)', `${s.sinistra.toFixed(3)} → ${s.destra.toFixed(3)}`);

for (const g of [-15, -7.3, 0.4, 15]) {
  await muoviRighello(g);
  await pausa();
  s = await statoDopo();
  a = attese(1200, 600, g);
  controlla(s.w === a.w && s.h === a.h && s.angoliPieni, `a ${g} gradi: ${a.w} × ${a.h}, angoli pieni`, `${s.w} × ${s.h}, pieni: ${s.angoliPieni}`);
}
controlla(s.detti === '15,0 gradi a destra', 'il righello arriva fino a 15 gradi', s.detti);

// 5. Con le altre modifiche
await muoviRighello(5);
await pausa();
await pagina.click('#cmd-specchia');
s = await statoDopo();
controlla(s.gradi === -5 && s.detti === '5,0 gradi a sinistra' && s.destra < s.sinistra - 0.03, 'specchiando, anche il verso del raddrizzamento si specchia', `${s.detti}, ${s.sinistra.toFixed(3)} → ${s.destra.toFixed(3)}`);
await pagina.click('#cmd-ruota-destra');
s = await statoDopo();
a = attese(600, 1200, 5);
controlla(s.gradi === -5 && s.w === a.w && s.h === a.h, 'ruotando di un quarto, il raddrizzamento resta e le misure si scambiano', `${s.w} × ${s.h}`);
await pagina.click('#cmd-annulla');
await pagina.click('#cmd-annulla');
s = await statoDopo();
controlla(s.gradi === 5 && s.righello === 5, 'annullando si torna indietro passo per passo, righello compreso');

// 6. Doppio clic sul righello: di nuovo diritta
await pagina.dblclick('#gradi');
await pausa();
s = await statoDopo();
controlla(s.gradi === 0 && s.detti === 'Diritta' && s.avviso === '' && s.w === 1200 && s.h === 600, 'il doppio clic sul righello la rimette diritta, intera');

// 7. Esc chiude prima il righello, poi chiede se lasciare le modifiche
await muoviRighello(2);
await pagina.focus('#gradi');
await pagina.keyboard.press('Escape');
controlla(await pagina.locator('#righello').isHidden() && await pagina.locator('#griglia').isHidden() && await pagina.locator('#banco-lavoro').isVisible(), 'il primo Esc chiude il righello');
await pagina.keyboard.press('Escape');
controlla(await pagina.locator('#conferma-lascia').isVisible(), 'il secondo Esc chiede se lasciare le modifiche');
await pagina.click('#conferma-lascia button[value="lascia"]');
await pagina.locator('#banco-lavoro').waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
controlla(await pagina.locator('#banco-lavoro').isHidden(), 'e poi si torna a guardare');

// 8. Riaprendo, si riparte da diritta; l'originale non è cambiato
await pagina.mouse.move(640, 300);
await pagina.click('#cmd-sistema');
s = await statoDopo();
controlla(s.gradi === 0 && await pagina.locator('#righello').isHidden(), 'riaprendo il banco si riparte dalla foto com\'è');
controlla(await impronta() === improntaIniziale, 'il file originale è identico, byte per byte');

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
