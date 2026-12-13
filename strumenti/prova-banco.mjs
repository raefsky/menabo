// Prova della tappa 1 (aggiornata alla tappa 8): il tavolo vuoto.
//   node strumenti/prova-banco.mjs [cartella-per-le-foto]
// Serve l'app su 127.0.0.1, la apre in Chromium e controlla: caratteri inclusi,
// testo più grande (anche dopo una ricarica), nomi dei comandi, scheda delle informazioni,
// funzionamento senza rete, manifesto e icone, movimento ridotto, contrasto,
// e che nessuna richiesta esca dal computer.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { servi } from './servi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const cartellaFoto = process.argv[2];
if (cartellaFoto) mkdirSync(cartellaFoto, { recursive: true });

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${!condizione && dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

// 0. I file pubblicati corrispondono ai sorgenti
try {
  execFileSync('node', [join(radice, 'strumenti/monta.mjs'), '--verifica'], { stdio: 'pipe' });
  controlla(true, 'index.html e sw.js sono montati dai sorgenti attuali');
} catch {
  controlla(false, 'index.html e sw.js sono montati dai sorgenti attuali', 'esegui node strumenti/monta.mjs');
}

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 } });

// Tutto ciò che non è 127.0.0.1 viene bloccato e contato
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

await pagina.goto(url);
await pagina.evaluate(() => document.fonts.ready);
// Il carattere dei testi si carica quando serve la prima volta
await pagina.evaluate(() => document.fonts.load('400 16px "Libre Franklin"'));

// 1. Il tavolo
controlla(await pagina.title() === 'Menabò', 'il titolo della pagina è Menabò');
controlla(await pagina.locator('h1').textContent() === 'Menabò', 'la testata dice Menabò');
const caratteri = await pagina.evaluate(() => ({
  titoli: document.fonts.check('700 40px "Bodoni Moda"'),
  comandi: document.fonts.check('400 16px "Oswald"'),
  testi: document.fonts.check('400 16px "Libre Franklin"'),
  caricati: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')),
}));
controlla(caratteri.caricati.includes('Bodoni Moda'), 'il carattere dei titoli è caricato dall\'app', caratteri.caricati.join(', '));
controlla(caratteri.caricati.includes('Oswald'), 'il carattere dei comandi è caricato dall\'app', caratteri.caricati.join(', '));
controlla(caratteri.caricati.includes('Libre Franklin'), 'il carattere dei testi è caricato dall\'app', caratteri.caricati.join(', '));
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '1-tavolo.png') });

// 2. Il nome dei comandi
const etichetta = pagina.locator('#etichetta');
await pagina.hover('#cmd-testo');
controlla(await etichetta.isVisible() && await etichetta.textContent() === 'Testo più grande', 'al passaggio del mouse compare "Testo più grande"');
await pagina.mouse.move(150, 700);
controlla(await etichetta.isHidden(), 'togliendo il mouse il nome sparisce');
await pagina.keyboard.press('Tab');
controlla(await etichetta.isVisible(), 'con la tastiera il nome compare sul comando raggiunto');
await pagina.keyboard.press('Escape');
controlla(await etichetta.isHidden(), 'Esc nasconde il nome');

// 3. Testo più grande, anche dopo una ricarica
const misura = () => pagina.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
const prima = await misura();
// Con la tastiera: con il mouse, il testo che cresce sposta i comandi, e sotto il mouse ne arriva un altro
await pagina.focus('#cmd-testo');
await pagina.keyboard.press('Enter');
const dopo = await misura();
controlla(dopo > prima * 1.2, 'il comando ingrandisce il testo', `${prima}px → ${dopo}px`);
controlla(await pagina.getAttribute('#cmd-testo', 'aria-pressed') === 'true', 'il comando risulta premuto');
controlla(await etichetta.textContent() === 'Testo normale', 'il nome del comando diventa "Testo normale"', await etichetta.textContent());
const testoInvito = await pagina.locator('.invito').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
controlla(testoInvito >= 21, 'anche le frasi del tavolo crescono', `${testoInvito}px`);
const etichettaGrande = await etichetta.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
controlla(etichettaGrande >= 18, 'anche i nomi dei comandi crescono', `${etichettaGrande}px`);
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '2-testo-grande.png') });
await pagina.reload();
controlla(await misura() === dopo, 'dopo una ricarica il testo resta grande');
await pagina.click('#cmd-testo');
controlla(await misura() === prima, 'un altro clic lo riporta normale');

// 4. La scheda delle informazioni
await pagina.click('#cmd-info');
const scheda = pagina.locator('#scheda-info');
controlla(await scheda.isVisible(), 'il cartellino apre la scheda delle informazioni');
const testoScheda = await scheda.textContent();
controlla(/Versione \d+\.\d+\.\d+/.test(testoScheda), 'la scheda mostra la versione');
controlla(testoScheda.includes('Open Font License'), 'la scheda cita la licenza dei caratteri');
for (const nome of ['bodoni-moda', 'oswald', 'libre-franklin']) {
  const r = await pagina.request.get(url + `caratteri/licenze/${nome}.txt`);
  controlla(r.ok() && (await r.text()).includes('SIL Open Font License'), `la licenza di ${nome} è inclusa`);
}
if (cartellaFoto) await pagina.screenshot({ path: join(cartellaFoto, '3-informazioni.png') });
await pagina.keyboard.press('Escape');
controlla(await scheda.isHidden(), 'Esc chiude la scheda');

// 5. Contrasto delle scritte sul fondo
const contrasto = await pagina.evaluate(() => {
  const rgb = (c) => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const fondo = lum(rgb(getComputedStyle(document.body).backgroundColor));
  const misura = (sel) => { const l = lum(rgb(getComputedStyle(document.querySelector(sel)).color)); return (Math.max(l, fondo) + 0.05) / (Math.min(l, fondo) + 0.05); };
  return { titolo: misura('h1'), invito: misura('.invito'), motto: misura('.motto') };
});
controlla(contrasto.titolo >= 7, 'contrasto della testata alto', contrasto.titolo.toFixed(1));
controlla(contrasto.invito >= 7, 'contrasto delle frasi alto', contrasto.invito.toFixed(1));
controlla(contrasto.motto >= 4.5, 'contrasto del motto sufficiente', contrasto.motto.toFixed(1));

// 6. Manifesto e icone, per installare l'app
const manifesto = await (await pagina.request.get(url + 'manifest.webmanifest')).json();
controlla(manifesto.name === 'Menabò' && manifesto.display === 'standalone' && manifesto.start_url === './', 'il manifesto descrive un\'app installabile');
for (const icona of manifesto.icons) {
  const lato = await pagina.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode(); return `${img.naturalWidth}x${img.naturalHeight}`;
  }, icona.src);
  controlla(lato === icona.sizes, `l'icona ${icona.src} misura ${icona.sizes}`, lato);
}

// 7. Senza rete
await pagina.evaluate(() => navigator.serviceWorker.ready);
await pagina.reload();
controlla(await pagina.evaluate(() => !!navigator.serviceWorker.controller), 'la copia per lavorare senza rete è attiva');
await contesto.setOffline(true);
await pagina.reload();
await pagina.evaluate(() => document.fonts.ready);
controlla(await pagina.locator('h1').textContent() === 'Menabò', 'senza rete l\'app si apre lo stesso');
controlla(await pagina.evaluate(() => [...document.fonts].some((f) => f.family.includes('Bodoni Moda') && f.status === 'loaded')), 'senza rete i caratteri ci sono');
await pagina.click('#cmd-info');
await pagina.click('#scheda-info .chiudi');
controlla(await scheda.isHidden(), 'senza rete i comandi funzionano');
await contesto.setOffline(false);

// 8. Movimento ridotto
const calmo = await browser.newContext({ reducedMotion: 'reduce' });
await calmo.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : (usciti.push(route.request().url()), route.abort()));
const paginaCalma = await calmo.newPage();
await paginaCalma.goto(url);
const transizione = await paginaCalma.locator('#cmd-apri-grande').evaluate((e) => getComputedStyle(e).transitionDuration);
controlla(transizione.split(',').every((t) => parseFloat(t) === 0), 'con il movimento ridotto i comandi non si muovono', transizione);
const transizioneNormale = await pagina.locator('#cmd-apri-grande').evaluate((e) => getComputedStyle(e).transitionDuration);
controlla(transizioneNormale.split(',').some((t) => parseFloat(t) > 0), 'altrimenti si muovono appena', transizioneNormale);
await calmo.close();

// 9. Nessun errore, niente fuori dal computer
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(usciti.length === 0, 'nessuna richiesta esce dal computer', usciti.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non superati.` : '\nTutti i controlli superati.');
process.exit(falliti ? 1 : 0);
