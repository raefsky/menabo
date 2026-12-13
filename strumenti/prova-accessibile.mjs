// Prova della tappa 17, parte due: tastiera, lettori di schermo, contrasto, movimento ridotto.
//   node strumenti/prova-accessibile.mjs
// Fa tutto il percorso senza mouse: apre la cartella, sceglie una foto, la gira, salva una copia.
// Poi misura il contrasto dei testi sui pixel veri dello schermo, e prova il movimento ridotto.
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
await contesto.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()));
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Chiare');
});
await pagina.goto(url);

// Tre foto chiare: il contatore e i comandi devono leggersi anche sopra di loro
await pagina.evaluate(async () => {
  const cartella = await (await navigator.storage.getDirectory()).getDirectoryHandle('Chiare', { create: true });
  for (let i = 1; i <= 3; i++) {
    const t = document.createElement('canvas'); t.width = 600; t.height = 400;
    const g = t.getContext('2d');
    g.fillStyle = `hsl(${i * 90}, 60%, 85%)`; g.fillRect(0, 0, 600, 400);
    const dati = await new Promise((ok) => t.toBlob(ok, 'image/jpeg', 0.9));
    const w = await (await cartella.getFileHandle(`foto ${i}.jpg`, { create: true })).createWritable();
    await w.write(dati); await w.close();
  }
});

const fuoco = () => pagina.evaluate(() => {
  const e = document.activeElement;
  return { id: e?.id || '', classe: typeof e?.className === 'string' ? e.className : '', anello: !!e && e !== document.body && e.matches(':focus-visible') };
});
const annuncio = () => pagina.locator('#annuncio').textContent();
const tab = async (id, volte = 40) => {
  for (let i = 0; i < volte; i++) { await pagina.keyboard.press('Tab'); if ((await fuoco()).id === id) return true; }
  return false;
};

// 1. Dal tavolo al provino, solo con la tastiera
controlla(await tab('cmd-apri-grande'), 'con Tab si arriva al cassetto «Apri una cartella»');
await pagina.keyboard.press('Enter');
await pagina.waitForSelector('.miniatura[aria-selected="true"]');
await pagina.waitForTimeout(200);
controlla((await annuncio()).includes('3 immagini'), 'il lettore di schermo sente quante foto ci sono', await annuncio());
const nomeMiniatura = await pagina.evaluate(() => {
  const m = document.querySelector('.miniatura[data-indice="1"]');
  return { nome: m.getAttribute('aria-label'), testo: m.textContent.trim() };
});
controlla(nomeMiniatura.nome === 'foto 2.jpg' && nomeMiniatura.testo === '', 'il nome di una miniatura è il nome del file, senza i numeri della pellicola', JSON.stringify(nomeMiniatura));
await pagina.focus('.miniatura[aria-selected="true"]');
await pagina.keyboard.press('ArrowRight');
let f = await fuoco();
controlla(f.classe.includes('miniatura') && await pagina.evaluate(() => document.activeElement.dataset.indice) === '1', 'la freccia destra passa alla foto dopo, nel provino');

// 2. In camera oscura
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'foto 2.jpg');
await pagina.waitForTimeout(200);
controlla((await annuncio()) === 'foto 2.jpg, 2 di 3', 'il lettore di schermo sente nome e posizione della foto', await annuncio());
controlla(await pagina.getAttribute('#foto', 'alt') === 'foto 2.jpg', 'la foto ha come testo alternativo il suo nome');
await pagina.keyboard.press('ArrowRight');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'foto 3.jpg');
controlla(true, 'la freccia destra passa alla foto dopo, in camera oscura');
await pagina.keyboard.press('ArrowLeft');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'foto 2.jpg');

// 3. Sistemare: il fuoco si sposta da solo, e l'anello si vede
controlla(await tab('cmd-sistema'), 'con Tab si arriva a «Sistema questa foto»');
await pagina.keyboard.press('Enter');
await pagina.waitForSelector('#banco-lavoro:not([hidden])');
await pagina.waitForTimeout(200);
f = await fuoco();
controlla(f.id === 'cmd-ruota-destra' && f.anello, 'sul banco il fuoco va su «Ruota a destra», con l\'anello visibile', JSON.stringify(f));
await pagina.keyboard.press('Enter');
controlla(await tab('cmd-squadrette'), 'con Tab si arriva alle squadrette');
await pagina.keyboard.press('Enter');
await pagina.waitForTimeout(200);
f = await fuoco();
controlla(f.id === 'taglio' && f.anello, 'le squadrette prendono il fuoco, con l\'anello visibile');
const prima = await pagina.evaluate(() => document.getElementById('taglio').getAttribute('aria-label'));
await pagina.keyboard.press('Shift+ArrowLeft');
await pagina.waitForTimeout(100);
const dopo = await pagina.evaluate(() => document.getElementById('taglio').getAttribute('aria-label'));
controlla(prima !== dopo, 'le frecce cambiano il taglio, e il suo nome dice la misura nuova', `${prima} → ${dopo}`);
await pagina.keyboard.press('Escape');
await pagina.waitForTimeout(200);
f = await fuoco();
controlla(f.id === 'cmd-squadrette' && f.anello, 'Esc mette via le squadrette e il fuoco torna al loro pulsante');

// 4. Salvare
await pagina.keyboard.press('Control+s');
await pagina.waitForSelector('#scheda-salva[open]');
f = await fuoco();
controlla(f.id === 'salva-nome', 'la scheda del salvataggio mette il fuoco sul nome');
await pagina.keyboard.press('Enter');
await pagina.waitForSelector('#biglietto:not([hidden])', { timeout: 10000 });
await pagina.waitForTimeout(300);
const salvata = await pagina.evaluate(async () => {
  const c = await (await navigator.storage.getDirectory()).getDirectoryHandle('Chiare');
  const m = await c.getDirectoryHandle('Menabò').catch(() => null);
  if (!m) return [];
  const nomi = []; for await (const [n] of m.entries()) nomi.push(n); return nomi;
});
controlla(salvata.length === 1, 'Invio salva la copia', salvata.join(', '));
f = await fuoco();
controlla(f.anello, 'dopo il salvataggio il fuoco si vede ancora', JSON.stringify(f));
controlla(await pagina.locator('#biglietto').getAttribute('role') === 'status', 'il biglietto del salvataggio si fa sentire dal lettore di schermo');
// Esc chiude il biglietto, poi lascia il banco e torna a guardare la foto
for (let i = 0; i < 3 && await pagina.locator('#banco-lavoro').isVisible(); i++) {
  await pagina.keyboard.press('Escape');
  await pagina.waitForTimeout(250);
}
controlla(await pagina.locator('#visore').isVisible() && await pagina.locator('#banco-lavoro').isHidden(), 'con Esc si torna a guardare la foto');

// 5. Il contrasto dei testi, misurato sui pixel dello schermo
async function contrasti(selettori) {
  const elementi = await pagina.evaluate((sel) => sel.map((s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    // Il riquadro delle lettere, non quello del pulsante: i bordi tratteggiati non sono testo
    const testo = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    let primo = null; while (testo.nextNode()) if (testo.currentNode.textContent.trim()) { primo = testo.currentNode; break; }
    const rr = document.createRange(); rr.selectNodeContents(primo || e);
    const r = rr.getBoundingClientRect();
    return { s, colore: getComputedStyle(e).color, box: { x: r.left, y: r.top, w: r.width, h: r.height } };
  }).filter(Boolean), selettori);
  const via = await pagina.addStyleTag({ content: '* { color: transparent !important; text-shadow: none !important; }' });
  await pagina.waitForTimeout(100);
  const png = (await pagina.screenshot()).toString('base64');
  await via.evaluate((n) => n.remove());
  return pagina.evaluate(async ({ png, elementi }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
    const t = document.createElement('canvas'); t.width = img.width; t.height = img.height;
    const g = t.getContext('2d'); g.drawImage(img, 0, 0);
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = (r, v, b) => 0.2126 * lin(r) + 0.7152 * lin(v) + 0.0722 * lin(b);
    const out = {};
    for (const el of elementi) {
      const m = el.colore.match(/[\d.]+/g).map(Number); const a = m[3] ?? 1;
      const d = g.getImageData(Math.floor(el.box.x), Math.floor(el.box.y), Math.max(1, Math.floor(el.box.w)), Math.max(1, Math.floor(el.box.h))).data;
      const tutti = [];
      for (let i = 0; i < d.length; i += 4) {
        const l1 = L(m[0] * a + d[i] * (1 - a), m[1] * a + d[i + 1] * (1 - a), m[2] * a + d[i + 2] * (1 - a));
        const l2 = L(d[i], d[i + 1], d[i + 2]);
        tutti.push((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
      }
      // Il caso peggiore, lasciando fuori il 5% dei pixel: gli angoli smussati e la grana della carta
      tutti.sort((x, y) => x - y);
      out[el.s] = tutti[Math.floor(tutti.length * 0.05)];
    }
    return out;
  }, { png, elementi });
}
await pagina.mouse.move(640, 400);
await pagina.waitForTimeout(200);
let c = await contrasti(['#contatore']);
controlla(c['#contatore'] >= 4.5, 'il contatore «2 di 3» si legge anche sopra una foto chiara', c['#contatore']?.toFixed(2));
const striscia = await pagina.evaluate(() => getComputedStyle(document.querySelector('.comandi')).backgroundColor);
controlla(/rgba\(20, 17, 17, 0\.8/.test(striscia), 'in camera oscura le icone stanno su una striscia scura', striscia);
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('visore').hidden);
await pagina.waitForTimeout(300);
c = await contrasti(['.titolo-timbri', '#cmd-nuovo-timbro', '#nota-timbri', '#nota-provino', '.motto']);
for (const [s, v] of Object.entries(c)) controlla(v >= 4.5, `sul tavolo il testo ${s} si legge bene`, v.toFixed(2));

// 6. Movimento ridotto: niente animazioni né passaggi lenti
await pagina.emulateMedia({ reducedMotion: 'reduce' });
const mosse = await pagina.evaluate(() => {
  const lenti = [];
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    const durata = (v) => Math.max(...v.split(',').map((x) => parseFloat(x) * (x.trim().endsWith('ms') ? 0.001 : 1)));
    if (cs.animationName !== 'none' && durata(cs.animationDuration) > 0) lenti.push(e.id || e.className);
    if (durata(cs.transitionDuration) > 0 && cs.transitionProperty !== 'none') lenti.push(e.id || e.className);
  }
  return lenti;
});
controlla(mosse.length === 0, 'con il movimento ridotto non si muove niente', mosse.slice(0, 5).join(', '));

controlla(errori.length === 0, 'nessun errore nella console', errori.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli falliti` : '\nTutti i controlli sono passati');
process.exit(falliti ? 1 : 0);
