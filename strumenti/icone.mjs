// Disegna le icone PNG dell'app partendo da icone/icona.svg.
//   node strumenti/icone.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(radice, 'icone/icona.svg'), 'utf8');
const browser = await chromium.launch();
const pagina = await browser.newPage({ deviceScaleFactor: 1 });

async function disegna(lato, nome, mascherabile = false) {
  // L'icona mascherabile ha più margine e il fondo pieno fino ai bordi
  const contenuto = mascherabile
    ? `<div style="width:${lato}px;height:${lato}px;background:#141111;display:grid;place-items:center"><div style="width:${lato * 0.8}px;height:${lato * 0.8}px">${svg}</div></div>`
    : `<div style="width:${lato}px;height:${lato}px">${svg}</div>`;
  await pagina.setViewportSize({ width: lato, height: lato });
  await pagina.setContent(`<style>html,body{margin:0;background:transparent}svg{width:100%;height:100%;display:block}</style>${contenuto}`);
  await pagina.screenshot({ path: join(radice, 'icone', nome), omitBackground: !mascherabile });
  console.log(`Scritta icone/${nome}`);
}

await disegna(180, 'menabo-180.png');
await disegna(192, 'menabo-192.png');
await disegna(512, 'menabo-512.png');
await disegna(512, 'menabo-maskable-512.png', true);
await browser.close();
