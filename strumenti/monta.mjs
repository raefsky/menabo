// Monta l'app pubblicata dai sorgenti in src/.
//   node strumenti/monta.mjs             scrive index.html e sw.js
//   node strumenti/monta.mjs --verifica  controlla che siano aggiornati, senza scrivere
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const leggi = (p) => readFileSync(join(radice, p), 'utf8');
const verifica = process.argv.includes('--verifica');

const versione = leggi('src/versione.txt').trim();
const css = leggi('src/css/app.css');
const fileJs = readdirSync(join(radice, 'src/js')).filter((f) => f.endsWith('.js')).sort();
const js = '(() => {\n\'use strict\';\n' + fileJs.map((f) => `// ---- ${f}\n` + leggi('src/js/' + f)).join('\n') + '\n})();';

// I file condividono un solo spazio di nomi: lo stesso nome in due file rompe tutta l'app
const visti = new Map();
for (const f of fileJs) {
  for (const [, nome] of leggi('src/js/' + f).matchAll(/^(?:const|let|var|(?:async )?function\*?|class) +([A-Za-z_$][\w$]*)/gm)) {
    if (visti.has(nome)) { console.error(`Il nome «${nome}» c'è sia in ${visti.get(nome)} sia in ${f}.`); process.exit(1); }
    visti.set(nome, f);
  }
}

// Le funzioni di sostituzione evitano che "$" nei sorgenti venga interpretato
const index = leggi('src/index.html')
  .replace('@@css@@', () => css.trimEnd())
  .replace('@@js@@', () => js)
  .replaceAll('@@versione@@', () => versione);

// I file che il service worker conserva per funzionare senza rete
const elenco = (cartella, filtro) => readdirSync(join(radice, cartella)).filter(filtro).sort().map((f) => `${cartella}/${f}`);
const fileApp = [
  'index.html',
  'manifest.webmanifest',
  ...elenco('icone', (f) => /\.(png|svg)$/.test(f)),
  ...elenco('caratteri', (f) => f.endsWith('.woff2')),
  ...elenco('caratteri/licenze', (f) => f.endsWith('.txt')),
];

const impronta = createHash('sha256');
impronta.update(index);
for (const f of fileApp.slice(1)) impronta.update(readFileSync(join(radice, f)));
const breve = impronta.digest('hex').slice(0, 12);

const sw = leggi('src/sw.js')
  .replaceAll('@@versione@@', () => versione)
  .replaceAll('@@impronta@@', () => breve)
  .replace('@@file@@', () => JSON.stringify(['./', ...fileApp], null, 2));

const uscite = { 'index.html': index, 'sw.js': sw };
let diversi = 0;
for (const [nome, contenuto] of Object.entries(uscite)) {
  const percorso = join(radice, nome);
  const attuale = existsSync(percorso) ? readFileSync(percorso, 'utf8') : null;
  if (verifica) {
    if (attuale !== contenuto) { console.error(`${nome} non è aggiornato: esegui node strumenti/monta.mjs`); diversi++; }
  } else if (attuale !== contenuto) {
    writeFileSync(percorso, contenuto);
    console.log(`Scritto ${nome}`);
  }
}
if (verifica) {
  if (diversi) process.exit(1);
  console.log('index.html e sw.js sono aggiornati.');
} else {
  console.log(`Menabò ${versione}, impronta ${breve}.`);
}
