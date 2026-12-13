// Prova della tappa 10: i timbri.
//   node strumenti/prova-timbri.mjs [cartella-per-le-foto]
// Le cartelle sono nello spazio privato del browser (OPFS), con immagini generate.
// Si provano: creare, cambiare e togliere i timbri; timbrare con il clic e con i tasti,
// sul provino e in camera oscura; i segni che restano dopo aver ricaricato la pagina;
// la copia che va nella cartella del timbro; il provino di un timbro, da più cartelle,
// con una foto sparita e con il permesso dimenticato; il modo ridotto.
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
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: cartellaFoto ? 2 : 1, acceptDownloads: true });
  await contesto.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1') return route.continue();
    usciti.push(u.href);
    return route.abort();
  });
  await contesto.addInitScript((ridotta) => {
    if (ridotta) { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; return; }
    // La finestra per scegliere una cartella: dà quella che la prova ha deciso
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

// Le cartelle: "Foto" con tre immagini, "Altre" con due. Ognuna ha un colore pieno.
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
const cartellaOPFS = (percorso) => `(async () => { let c = await navigator.storage.getDirectory(); for (const p of ${JSON.stringify(percorso)}) c = await c.getDirectoryHandle(p); return c; })()`;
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
const sulRack = () => pagina.evaluate(() => [...document.querySelectorAll('#timbri .timbro')].map((b) => ({
  nome: b.querySelector('.nome').textContent, premuto: b.getAttribute('aria-pressed') === 'true', tasto: b.getAttribute('aria-keyshortcuts'),
})));
const segniSulProvino = () => pagina.evaluate(() => Object.fromEntries([...document.querySelectorAll('.miniatura')].map((m) => [
  m.dataset.nome, [...m.querySelectorAll('.segni .impronta')].map((i) => i.textContent),
])));
const scelta = () => pagina.evaluate(() => document.querySelector('.miniatura[aria-selected="true"]')?.dataset.nome);
const premi = (nome) => pagina.click(`#timbri .timbro:has(.nome:text-is("${nome}"))`);
const nota = () => pagina.textContent('#nota-timbri');

async function creaTimbro(nome, cartella) {
  await pagina.click('#cmd-nuovo-timbro');
  await pagina.fill('#timbro-nome', nome);
  if (cartella) {
    await pagina.evaluate((c) => { window.__prossima = c; }, cartella);
    await pagina.click('#cmd-timbro-cartella');
    await pagina.waitForFunction((c) => document.getElementById('timbro-cartella').textContent.includes(c), cartella);
  }
  await pagina.click('#modulo-timbro button[value="fatto"]');
  await pagina.waitForFunction(() => !document.getElementById('scheda-timbro').open || !document.getElementById('timbro-errore').hidden);
}
async function apriCartella(nome) {
  await pagina.evaluate((c) => { window.__prossima = c; }, nome);
  await pagina.click(nome === 'Foto' && await pagina.locator('#cmd-apri-grande').isVisible() ? '#cmd-apri-grande' : '#cmd-apri');
  await pagina.waitForFunction((c) => document.getElementById('nota-provino').textContent.includes(c) && document.querySelector('.miniatura[aria-selected="true"]'), nome);
}
const originali = await impronte();
// Prima di ricaricare: una lettura dell'archivio arriva solo dopo le scritture già chieste
const ricarica = async () => {
  await pagina.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open('menabo');
    r.onsuccess = () => { const tx = r.result.transaction(['segni', 'timbri'], 'readonly'); tx.objectStore('segni').getAll(); tx.oncomplete = () => { r.result.close(); ok(); }; };
    r.onerror = () => ok();
  }));
  await pagina.reload();
};

// ---------- 1. Il portatimbri vuoto, e i primi timbri ----------
controlla(await pagina.locator('#portatimbri').isVisible() && (await nota()).includes('Prepara un timbro'), 'sul tavolo c\'è il portatimbri, che invita a preparare un timbro');
controlla(await pagina.locator('#cmd-sistema-timbri').isHidden(), 'senza timbri non c\'è niente da sistemare');
await pagina.click('#cmd-nuovo-timbro');
controlla(await pagina.locator('#scheda-timbro').isVisible() && await pagina.evaluate(() => document.activeElement.id) === 'timbro-nome', '«Nuovo timbro» apre la scheda, pronta per il nome');
await pagina.click('#modulo-timbro button[value="fatto"]');
controlla((await pagina.textContent('#timbro-errore')).includes('Scrivi un nome'), 'senza nome la scheda lo chiede');
await pagina.fill('#timbro-nome', 'Blog');
await pagina.click('#modulo-timbro button[value="fatto"]');
controlla((await pagina.textContent('#timbro-errore')).includes('Scegli la cartella'), 'senza cartella la scheda la chiede');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-nuovo-timbro.png') });
await pagina.click('#modulo-timbro button[value="lascia"]');
controlla((await sulRack()).length === 0, '«Lascia stare» non crea niente');
await creaTimbro('Blog', 'Cartella blog');
await creaTimbro('Podcast', 'Cartella podcast');
await creaTimbro('blog', 'Cartella blog');
controlla((await pagina.textContent('#timbro-errore')).includes('C\'è già un timbro con questo nome'), 'due timbri con lo stesso nome non si possono avere');
await pagina.click('#modulo-timbro button[value="lascia"]');
let rack = await sulRack();
controlla(rack.map((t) => t.nome).join() === 'Blog,Podcast' && rack[0].tasto === '1' && rack[1].tasto === '2', 'sul portatimbri ci sono Blog e Podcast, con i tasti 1 e 2', JSON.stringify(rack));
controlla(await pagina.locator('#cmd-sistema-timbri').isVisible(), 'compare «Sistema i timbri»');

// ---------- 2. Timbrare sul provino ----------
await apriCartella('Foto');
controlla(await scelta() === 'a mare.png', 'aperta la cartella, è scelta la prima foto');
await premi('Blog');
let segni = await segniSulProvino();
controlla(JSON.stringify(segni['a mare.png']) === '["Blog"]', 'un clic sul timbro timbra la foto cerchiata', JSON.stringify(segni));
controlla((await sulRack())[0].premuto && !(await sulRack())[1].premuto, 'sul portatimbri si vede che la foto ha il timbro Blog');
await pagina.focus('.miniatura[aria-selected="true"]');
await pagina.keyboard.press('2');
segni = await segniSulProvino();
controlla(JSON.stringify(segni['a mare.png']) === '["Blog","Podcast"]', 'il tasto 2 timbra con il secondo timbro: una foto può averne due', JSON.stringify(segni));
controlla(await pagina.evaluate(() => document.querySelector('.miniatura[data-nome="a mare.png"]').getAttribute('aria-label')) === 'a mare.png, timbri: Blog, Podcast', 'chi usa un lettore di schermo sente i timbri della foto');
await pagina.keyboard.press('ArrowRight');
controlla(await scelta() === 'b bosco.png' && !(await sulRack()).some((t) => t.premuto), 'scegliendo un\'altra foto, il portatimbri mostra i suoi timbri (nessuno)');
await pagina.keyboard.press('1');
await premi('Blog');
segni = await segniSulProvino();
controlla(segni['b bosco.png'].length === 0, 'un secondo clic sullo stesso timbro toglie il segno', JSON.stringify(segni));
await pagina.keyboard.press('ArrowRight');
await pagina.keyboard.press('1');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-provino-timbrato.png') });
controlla((await nota()).includes('c sole.png: timbro Blog'), 'una frase dice cosa è stato timbrato', await nota());

// ---------- 3. I segni restano dopo aver ricaricato la pagina ----------
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 2);
controlla(true, 'ricaricata la pagina, i timbri sono ancora sul portatimbri');
await apriCartella('Foto');
segni = await segniSulProvino();
controlla(JSON.stringify(segni) === JSON.stringify({ 'a mare.png': ['Blog', 'Podcast'], 'b bosco.png': [], 'c sole.png': ['Blog'] }), 'riaprendo la cartella, ogni foto ritrova i suoi segni', JSON.stringify(segni));

// ---------- 4. In camera oscura ----------
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'a mare.png' && document.getElementById('foto').complete);
const segniFoto = () => pagina.evaluate(() => [...document.querySelectorAll('#segni-foto .impronta')].map((i) => i.textContent));
controlla(JSON.stringify(await segniFoto()) === '["Blog","Podcast"]' && await pagina.locator('#portatimbri').isVisible(), 'in camera oscura si vedono i segni della foto, e il portatimbri è in basso');
await pagina.keyboard.press('2');
controlla(JSON.stringify(await segniFoto()) === '["Blog"]', 'in camera oscura il tasto 2 toglie il timbro Podcast');
await pagina.keyboard.press('2');
controlla(JSON.stringify(await segniFoto()) === '["Blog","Podcast"]', 'e lo rimette');
if (cartellaFoto) { await pagina.mouse.move(640, 400); await pagina.screenshot({ path: join(cartellaFoto, '3-camera-oscura.png') }); }

// ---------- 5. Salvare: la copia va nella cartella del timbro ----------
await pagina.click('#cmd-sistema');
controlla(await pagina.locator('#portatimbri').isHidden(), 'mentre si sistema, il portatimbri si fa da parte');
await pagina.click('#cmd-ruota-destra');
await pagina.click('#cmd-salva');
await pagina.waitForFunction(() => /^Peserà/.test(document.getElementById('salva-peso').textContent));
const destini = await pagina.evaluate(() => [...document.querySelectorAll('#salva-destino label')].map((l) => l.textContent + (l.querySelector('input').checked ? '*' : '')));
controlla(JSON.stringify(destini) === '["Blog*","Podcast","Menabò"]', 'la scheda propone i destini della foto, con il primo timbro già scelto', JSON.stringify(destini));
controlla(await pagina.textContent('#salva-dove') === 'Nasce nella cartella Cartella blog.', 'e dice la cartella del timbro');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '4-salva-destino.png') });
await pagina.click('#cmd-salva-copia');
await pagina.waitForFunction(() => !document.getElementById('biglietto').hidden);
controlla(JSON.stringify(await contenuto(['Cartella blog'])) === '["a mare menabò.png"]', 'la copia nasce nella cartella del timbro Blog, senza sottocartelle');
controlla((await pagina.textContent('#biglietto-testo')).includes('nella cartella Cartella blog'), 'il messaggio dice la cartella del timbro');
await pagina.click('#cmd-salva');
await pagina.click('#salva-destino label:has-text("Menabò") span');
controlla(await pagina.textContent('#salva-dove') === 'Nasce nella cartella «Menabò», dentro Foto.', 'scegliendo «Menabò», la copia va nella sottocartella accanto alla foto');
await pagina.click('#cmd-salva-copia');
await pagina.waitForFunction(() => /dentro Foto/.test(document.getElementById('biglietto-testo').textContent));
controlla(JSON.stringify(await contenuto(['Foto', 'Menabò'])) === '["a mare menabò.png"]', 'ed è lì');
await pagina.click('#cmd-guarda');
await pagina.waitForFunction(() => document.getElementById('banco-lavoro').hidden);
await pagina.keyboard.press('ArrowRight');
await pagina.waitForFunction(() => document.getElementById('foto').dataset.nome === 'b bosco.png');
await pagina.click('#cmd-sistema');
await pagina.click('#cmd-salva');
controlla(await pagina.locator('#salva-destino').isHidden() && (await pagina.textContent('#salva-dove')).includes('«Menabò»'), 'una foto senza timbri va nella sottocartella «Menabò», senza scelte in più');
await pagina.click('#scheda-salva button[value="lascia"]');
await pagina.click('#cmd-guarda');
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => document.getElementById('visore').hidden);

// Una foto di un'altra cartella, con il timbro Blog
await apriCartella('Altre');
await pagina.keyboard.press('1');
await pagina.keyboard.press('ArrowRight');
await pagina.keyboard.press('2');

// ---------- 6. Aprire un timbro ----------
controlla(await scelta() === 'y vaso.png', 'prima di aprire il timbro è scelta «y vaso»');
await pagina.dblclick('#timbri .timbro:has(.nome:text-is("Blog"))');
await pagina.waitForFunction(() => /Il timbro/.test(document.getElementById('nota-provino').textContent));
let nomi = await pagina.evaluate(() => [...document.querySelectorAll('.miniatura')].sort((a, b) => a.dataset.indice - b.dataset.indice).map((m) => m.dataset.nome));
controlla(JSON.stringify(nomi) === '["x faro.png","c sole.png"]', 'un doppio clic sul timbro mostra le sue foto da sistemare, da tutte e due le cartelle («a mare» ha già la sua copia)', JSON.stringify(nomi));
const testoNota = await pagina.textContent('#nota-provino');
controlla(testoNota.includes('2 foto da 2 cartelle') && testoNota.includes('torna alla cartella Altre'), 'la nota dice quante foto e da quante cartelle, e come tornare alla cartella', testoNota);
const linguette = () => pagina.evaluate(() => [...document.querySelectorAll('.linguetta')].map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')));
controlla(JSON.stringify(await linguette()) === '["Da sistemare · 2*","Copie fatte · 1"]', 'due linguette: «Da sistemare» e «Copie fatte»', JSON.stringify(await linguette()));
controlla(await pagina.evaluate(() => document.title) === 'Timbro Blog · Menabò', 'il titolo della pagina dice il timbro');
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura img').length === 2);
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '5-provino-timbro.png') });
await pagina.click('.linguetta:has-text("Copie fatte")');
await pagina.waitForFunction(() => /Copie fatte · 1/.test(document.querySelector('.linguetta[aria-pressed="true"]')?.textContent || ''));
nomi = await pagina.evaluate(() => [...document.querySelectorAll('.miniatura')].map((m) => m.dataset.nome));
controlla(JSON.stringify(nomi) === '["a mare menabò.png"]', '«Copie fatte» mostra la copia salvata con il timbro Blog', JSON.stringify(nomi));
await pagina.click('.linguetta:has-text("Da sistemare")');
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura').length === 2);
await pagina.click('.torna-cartella');
await pagina.waitForFunction(() => /Dalla cartella/.test(document.getElementById('nota-provino').textContent));
segni = await segniSulProvino();
controlla(JSON.stringify(segni) === JSON.stringify({ 'x faro.png': ['Blog'], 'y vaso.png': ['Podcast'] }), 'tornati alla cartella Altre: il doppio clic sul timbro non ha cambiato nessun segno', JSON.stringify(segni));

// ---------- 7. Una foto sparita fuori da Menabò ----------
await pagina.evaluate(async () => (await (await navigator.storage.getDirectory()).getDirectoryHandle('Altre')).removeEntry('x faro.png'));
await pagina.dblclick('#timbri .timbro:has(.nome:text-is("Blog"))');
await pagina.waitForFunction(() => /Il timbro/.test(document.getElementById('nota-provino').textContent) && document.querySelector('.miniatura[data-nome="x faro.png"] .vuota')?.textContent);
controlla(await pagina.textContent('.miniatura[data-nome="x faro.png"] .vuota') === 'Non c\'è più', 'sul provino del timbro, la foto sparita dice «Non c\'è più»');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => !document.getElementById('cartolina').hidden);
controlla((await pagina.textContent('#cartolina-titolo')).includes('non c\'è più') && await pagina.locator('#cmd-togli-segno').isVisible(), 'in camera oscura la scheda lo dice, e offre di togliere il timbro');
controlla(await pagina.textContent('#cmd-togli-segno') === 'Togli il timbro Blog', 'il pulsante dice quale timbro');
await pagina.click('#cmd-togli-segno');
controlla(await pagina.locator('#cmd-togli-segno').isHidden() && (await segniFoto()).length === 0, 'tolto il timbro, la foto sparita non ha più segni');
await pagina.keyboard.press('Escape');
await pagina.dblclick('#timbri .timbro:has(.nome:text-is("Blog"))');
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura').length === 1);
controlla(true, 'riaprendo il timbro, la foto sparita non c\'è più');

// ---------- 8. Il permesso dimenticato ----------
// Come dopo aver chiuso il browser: la pagina si ricarica, e il browser ha dimenticato i permessi
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 2);
await pagina.evaluate(() => {
  const p = FileSystemHandle.prototype;
  window.__q = p.queryPermission; window.__r = p.requestPermission;
  window.__permesso = 'prompt';
  p.queryPermission = async function () { return window.__permesso; };
  p.requestPermission = async function () { window.__permesso = 'granted'; return 'granted'; };
});
await pagina.dblclick('#timbri .timbro:has(.nome:text-is("Blog"))');
await pagina.waitForFunction(() => document.querySelector('.nota-matita .permesso'));
controlla(await pagina.locator('.torna-cartella').count() === 0, 'aperto un timbro dal tavolo vuoto, non c\'è una cartella a cui tornare');
const permessi = await pagina.evaluate(() => [...document.querySelectorAll('.nota-matita .permesso')].map((p) => p.textContent));
controlla(permessi.length === 1 && permessi[0].includes('Per vedere le foto di Foto serve il permesso'), 'senza permesso, la nota lo dice con un pulsante per la cartella', JSON.stringify(permessi));
await pagina.waitForFunction(() => document.querySelectorAll('.miniatura .vuota').length === 1);
controlla(await pagina.textContent('.miniatura .vuota') === 'Serve il permesso', 'le miniature aspettano il permesso');
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '6-permesso.png') });
await pagina.click('.nota-matita .permesso button');
await pagina.waitForFunction(() => !document.querySelector('.nota-matita .permesso') && document.querySelectorAll('.miniatura img').length === 1);
controlla(true, 'dato il permesso, le foto si vedono');
await pagina.evaluate(() => { const p = FileSystemHandle.prototype; p.queryPermission = window.__q; p.requestPermission = window.__r; });

// ---------- 9. Cambiare e togliere un timbro ----------
await pagina.click('#timbri .timbro:has(.nome:text-is("Blog"))', { modifiers: ['Alt'] });
controlla(await pagina.locator('#scheda-timbro').isVisible() && await pagina.inputValue('#timbro-nome') === 'Blog' && await pagina.locator('#cmd-togli-timbro').isVisible(), '⌥ e clic su un timbro aprono la sua scheda, per cambiarlo');
await pagina.fill('#timbro-nome', 'Diario');
await pagina.click('#modulo-timbro button[value="fatto"]');
await pagina.waitForFunction(() => !document.getElementById('scheda-timbro').open);
rack = await sulRack();
controlla(rack[0].nome === 'Diario', 'il timbro cambia nome sul portatimbri');
controlla(JSON.stringify(Object.values(await segniSulProvino())) === '[["Diario"]]', 'e i segni sul provino prendono il nome nuovo', JSON.stringify(await segniSulProvino()));
await pagina.click('#cmd-sistema-timbri');
const elenco = await pagina.evaluate(() => [...document.querySelectorAll('#elenco-timbri li')].map((l) => l.querySelector('span').textContent));
controlla(JSON.stringify(elenco) === '["Diariova nella cartella Cartella blog","Podcastva nella cartella Cartella podcast"]', '«Sistema i timbri» li elenca con le loro cartelle', JSON.stringify(elenco));
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '7-sistema-timbri.png') });
await pagina.click('#elenco-timbri button[aria-label="Cambia il timbro Podcast"]');
await pagina.click('#cmd-togli-timbro');
controlla((await pagina.textContent('#togli-timbro-testo')).includes('Il segno sparisce da 2 foto. Le foto e le copie restano dove sono.'), 'togliere un timbro chiede conferma, e dice quante foto lo hanno', await pagina.textContent('#togli-timbro-testo'));
await pagina.click('#conferma-togli-timbro button[value="tieni"]');
controlla((await sulRack()).length === 2, '«Tieni il timbro» lo lascia');
await pagina.click('#cmd-togli-timbro');
await pagina.click('#conferma-togli-timbro button[value="togli"]');
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 1);
rack = await sulRack();
controlla(rack.map((t) => t.nome).join() === 'Diario', 'tolto il timbro, sul portatimbri resta solo Diario');
controlla(JSON.stringify(await contenuto(['Cartella podcast'])) === '[]', 'la cartella del timbro tolto non è stata toccata');
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 1);
await apriCartella('Foto');
segni = await segniSulProvino();
controlla(JSON.stringify(segni['a mare.png']) === '["Diario"]', 'ricaricata la pagina, il timbro tolto non c\'è più nemmeno sulle foto', JSON.stringify(segni));
controlla(JSON.stringify(await impronte()) === JSON.stringify(Object.fromEntries(Object.entries(originali).filter(([k]) => k !== 'Altre/x faro.png'))), 'nessuna foto è cambiata, byte per byte');
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await contesto.close();

// ---------- 10. Il modo ridotto: niente cartella, i segni valgono finché la pagina è aperta ----------
({ contesto, pagina } = await nuovoContesto(true));
const base = mkdtempSync(join(tmpdir(), 'menabo-timbri-'));
const disco = join(base, 'Disegni');
mkdirSync(disco);
const png = await pagina.evaluate(async () => {
  const t = document.createElement('canvas'); t.width = 60; t.height = 40;
  t.getContext('2d').fillRect(0, 0, 60, 40);
  return [...new Uint8Array(await (await new Promise((ok) => t.toBlob(ok, 'image/png'))).arrayBuffer())];
});
writeFileSync(join(disco, 'uno.png'), Buffer.from(png));
writeFileSync(join(disco, 'due.png'), Buffer.from(png));
await creaTimbro('Fumetto', null);
controlla(await pagina.locator('#timbri .timbro').count() === 1, 'nel modo ridotto il timbro nasce senza cartella');
await pagina.click('#cmd-nuovo-timbro');
controlla(await pagina.locator('#scelta-cartella-timbro').isHidden() && await pagina.locator('#timbro-nota-ridotto').isVisible(), 'e la scheda spiega che le copie vanno nei Download');
await pagina.click('#modulo-timbro button[value="lascia"]');
const scegli = async () => {
  const [finestra] = await Promise.all([pagina.waitForEvent('filechooser'), pagina.click('#cmd-apri-grande')]);
  await finestra.setFiles(disco);
  await pagina.waitForFunction(() => document.querySelector('.miniatura[aria-selected="true"]') === document.activeElement);
};
await scegli();
await pagina.keyboard.press('1');
controlla(JSON.stringify(await segniSulProvino()) === '{"due.png":["Fumetto"],"uno.png":[]}', 'nel modo ridotto si timbra lo stesso', JSON.stringify(await segniSulProvino()));
await pagina.dblclick('#timbri .timbro');
await pagina.waitForFunction(() => /Il timbro/.test(document.getElementById('nota-provino').textContent));
controlla(await pagina.locator('.miniatura').count() === 1, 'e il timbro si apre');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => document.getElementById('foto').complete && document.getElementById('foto').dataset.nome === 'due.png');
await pagina.click('#cmd-sistema');
await pagina.click('#cmd-ruota-destra');
await pagina.click('#cmd-salva');
await pagina.waitForFunction(() => /^Peserà/.test(document.getElementById('salva-peso').textContent));
controlla(await pagina.textContent('#salva-dove') === 'Il browser la mette nella cartella dei Download.', 'la copia di una foto timbrata va nei Download');
const [scarico] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#cmd-salva-copia')]);
controlla(scarico.suggestedFilename() === 'due menabò.png', 'e si scarica con il nome pronto', scarico.suggestedFilename());
await ricarica();
await pagina.waitForFunction(() => document.querySelectorAll('#timbri .timbro').length === 1);
await scegli();
controlla(JSON.stringify(await segniSulProvino()) === '{"due.png":[],"uno.png":[]}', 'ricaricata la pagina il timbro resta, ma i segni no (come previsto su Safari)');
await contesto.close();

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
