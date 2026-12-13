// Il provino: le foto della cartella su un foglio di pellicola nera, a strisce, come un provino a contatto.
// Anche con mille immagini restano nella pagina solo le strisce visibili,
// e le miniature si preparano in un lavoratore a parte, poche alla volta.
const tavolo = document.getElementById('tavolo');
const provinoZona = document.getElementById('provino-zona');
const notaProvino = document.getElementById('nota-provino');
const scorrimento = document.getElementById('scorrimento');
const binario = document.getElementById('binario');

const prov = {
  n: 0,
  colonne: 4, larghezza: 0, altezza: 0, striscia: 0, passo: 0, margine: 0, fascia: 0, spazio: 0,
  strisce: new Map(),   // numero della striscia -> elemento nella pagina
  piccole: new Map(),   // indice -> Blob della miniatura, oppure 'heic' o 'errore'
  inLavoro: new Set(),
  generazione: 0,
  selezionata: -1,
};
const MAX_PICCOLE = 2000;
const IN_PARALLELO = 2;
const ALTEZZA_PICCOLA = 240; // pixel: nitida anche sugli schermi ad alta densità

// Il lavoratore che rimpicciolisce le immagini, scritto qui e avviato da un Blob
function codiceLavoratore() {
  self.onmessage = async (e) => {
    const { id, generazione, file, altezza } = e.data;
    try {
      // Alcuni browser rifiutano o ignorano resizeHeight: allora si legge intera e si rimpicciolisce qui
      let bitmap;
      try { bitmap = await createImageBitmap(file, { resizeHeight: altezza, resizeQuality: 'medium' }); }
      catch { bitmap = await createImageBitmap(file); }
      const scala = Math.min(1, altezza / bitmap.height);
      const w = Math.max(1, Math.round(bitmap.width * scala));
      const h = Math.max(1, Math.round(bitmap.height * scala));
      const tela = new OffscreenCanvas(w, h);
      tela.getContext('2d').drawImage(bitmap, 0, 0, w, h);
      bitmap.close();
      const blob = await tela.convertToBlob({ type: 'image/webp', quality: 0.8 });
      self.postMessage({ id, generazione, blob });
    } catch {
      self.postMessage({ id, generazione, errore: true });
    }
  };
}
let lavoratore = null;
function prendiLavoratore() {
  if (lavoratore !== null) return lavoratore;
  try {
    if (!('OffscreenCanvas' in window) || !('createImageBitmap' in window)) throw new Error('non disponibile');
    const url = URL.createObjectURL(new Blob([`(${codiceLavoratore})()`], { type: 'text/javascript' }));
    lavoratore = new Worker(url);
    lavoratore.onmessage = (e) => {
      const { id, generazione, blob } = e.data;
      if (generazione !== prov.generazione) return;
      prov.inLavoro.delete(id);
      conserva(id, blob || (formatoDi(stato.voci[id]?.nome || '') === 'HEIC' ? 'heic' : 'errore'));
      aggiornaAppesa(id);
      pompa();
    };
  } catch {
    lavoratore = false; // senza lavoratore niente miniature: il filo mostra carte vuote
  }
  return lavoratore;
}

function conserva(indice, valore) {
  prov.piccole.set(indice, valore);
  if (prov.piccole.size > MAX_PICCOLE) {
    const piuVecchia = prov.piccole.keys().next().value;
    prov.piccole.delete(piuVecchia);
  }
}

// Le misure del foglio: quante foto per striscia, e quanto è alta ogni striscia
function misuraProvino() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  prov.margine = 1.2 * rem;          // bordo nero a destra e a sinistra
  prov.fascia = 1.3 * rem;           // la fascia con le perforazioni, sopra e sotto
  prov.spazio = 0.9 * rem;           // tra un fotogramma e l'altro
  const tra = 0.4 * rem;             // tra una striscia e l'altra
  const utile = Math.max(1, binario.clientWidth - 2 * prov.margine);
  prov.colonne = Math.max(2, Math.floor((utile + prov.spazio) / (10 * rem + prov.spazio)));
  prov.larghezza = (utile - (prov.colonne - 1) * prov.spazio) / prov.colonne;
  prov.altezza = prov.larghezza * 2 / 3;
  prov.striscia = prov.altezza + 2 * prov.fascia;
  prov.passo = prov.striscia + tra;
  const righe = Math.ceil(prov.n / prov.colonne);
  binario.style.height = (righe ? righe * prov.passo - tra : 0) + 2 * prov.margine * .6 + 'px';
}
const cimaStriscia = (r) => prov.margine * .6 + r * prov.passo;

function preparaProvino(voci, nomeCartella) {
  svuotaProvino();
  prov.n = voci.length;
  const quante = voci.length === 1 ? 'una immagine' : `${voci.length} immagini`;
  notaProvino.textContent = '';
  if (nomeCartella) {
    const b = document.createElement('b');
    b.textContent = nomeCartella;
    notaProvino.append('Dalla cartella ', b, `, ${quante}. Doppio clic su una foto per guardarla in camera oscura.`);
  } else {
    notaProvino.append(`${quante[0].toUpperCase() + quante.slice(1)}. Doppio clic su una foto per guardarla in camera oscura.`);
  }
  provinoZona.hidden = false;
  misuraProvino();
  scorrimento.scrollTop = 0;
  disegnaProvino();
}

function svuotaProvino() {
  prov.generazione++;
  for (const el of prov.strisce.values()) staccaStriscia(el);
  prov.strisce.clear();
  prov.piccole.clear();
  prov.inLavoro.clear();
  prov.selezionata = -1;
  prov.n = 0;
  binario.style.height = '0px';
  provinoZona.hidden = true;
}

function righeVisibili() {
  const cima = scorrimento.scrollTop - binario.offsetTop;
  const primo = Math.max(0, Math.floor(cima / prov.passo) - 2);
  const ultimo = Math.min(Math.ceil(prov.n / prov.colonne) - 1, Math.ceil((cima + scorrimento.clientHeight) / prov.passo) + 2);
  return [primo, ultimo];
}

// Il cerchio di matita grassa, un po' storto, sempre uguale per la stessa foto
function cerchioAMano(seme) {
  let x = (seme * 9301 + 49297) % 233280;
  const caso = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  const punti = [];
  const inizio = caso() * Math.PI * 2, passi = 22;
  for (let i = 0; i <= passi; i++) {
    const a = inizio + i / passi * Math.PI * 2 * 1.1;
    const k = 1 + (i / passi) * .07;
    punti.push(`${(50 + Math.cos(a) * 46 * k + (caso() - .5) * 2).toFixed(1)} ${(50 + Math.sin(a) * 44 * k + (caso() - .5) * 2).toFixed(1)}`);
  }
  return 'M' + punti.join(' L');
}

function fotogramma(indice) {
  const voce = stato.voci[indice];
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'miniatura';
  el.setAttribute('role', 'option');
  el.dataset.indice = indice;
  el.dataset.nome = voce.nome;
  el.draggable = true; // si può trascinare su un foglio del muro
  el.setAttribute('aria-label', voce.nome);
  el.setAttribute('aria-selected', String(indice === prov.selezionata));
  el.tabIndex = indice === prov.selezionata ? 0 : -1;
  const colonna = indice % prov.colonne;
  Object.assign(el.style, {
    left: prov.margine + colonna * (prov.larghezza + prov.spazio) + 'px',
    top: prov.fascia + 'px',
    width: prov.larghezza + 'px',
    height: prov.altezza + 'px',
  });
  const carta = document.createElement('span');
  carta.className = 'carta';
  const numero = document.createElement('span');
  numero.className = 'numero';
  numero.setAttribute('aria-hidden', 'true');
  // Il numero del fotogramma è un disegno della pellicola: sta nel CSS, non nel nome del pulsante
  numero.dataset.numero = `${indice + 1} ▸ ${indice + 1}A`;
  const cerchio = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  cerchio.setAttribute('class', 'cerchio');
  cerchio.setAttribute('viewBox', '0 0 100 100');
  cerchio.setAttribute('preserveAspectRatio', 'none');
  cerchio.setAttribute('aria-hidden', 'true');
  cerchio.innerHTML = `<path d="${cerchioAMano(indice + 7)}"/>`;
  el.append(carta, numero, cerchio);
  riempiCarta(indice, el);
  disegnaSegni(el, voce);
  return el;
}

function appendiStriscia(r) {
  const el = document.createElement('div');
  el.className = 'striscia';
  el.style.top = cimaStriscia(r) + 'px';
  el.style.height = prov.striscia + 'px';
  const fine = Math.min(prov.n, (r + 1) * prov.colonne);
  for (let i = r * prov.colonne; i < fine; i++) el.append(fotogramma(i));
  prov.strisce.set(r, el);
  binario.append(el);
}

function staccaStriscia(el) {
  // Se il fuoco stava su una foto che esce dalla pagina, passa al provino: la tastiera continua a funzionare
  if (el.contains(document.activeElement)) binario.focus({ preventScroll: true });
  for (const img of el.querySelectorAll('img')) URL.revokeObjectURL(img.src);
  el.remove();
}

const trovaFotogramma = (indice) => prov.strisce.get(Math.floor(indice / prov.colonne))?.querySelector(`[data-indice="${indice}"]`);

function riempiCarta(indice, el) {
  const carta = el.querySelector('.carta');
  const valore = prov.piccole.get(indice);
  const vecchia = carta.querySelector('img');
  if (vecchia) URL.revokeObjectURL(vecchia.src);
  carta.textContent = '';
  if (valore instanceof Blob) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = URL.createObjectURL(valore);
    carta.append(img);
  } else {
    const vuota = document.createElement('span');
    vuota.className = 'vuota';
    if (valore === 'heic') vuota.textContent = 'HEIC';
    else if (valore === 'errore') vuota.textContent = '?';
    else if (valore === 'sparito') vuota.textContent = 'Non c\'è più';
    else if (valore === 'permesso') vuota.textContent = 'Serve il permesso';
    carta.append(vuota);
  }
}

function aggiornaAppesa(indice) {
  const el = trovaFotogramma(indice);
  if (el) riempiCarta(indice, el);
}

function disegnaProvino() {
  if (!prov.n) return;
  const [primo, ultimo] = righeVisibili();
  for (const [r, el] of prov.strisce) {
    if (r < primo || r > ultimo) { staccaStriscia(el); prov.strisce.delete(r); }
  }
  for (let r = primo; r <= ultimo; r++) if (!prov.strisce.has(r)) appendiStriscia(r);
  pompa();
}

// Prepara le miniature mancanti, partendo da quelle a metà della finestra
function pompa() {
  const lav = prendiLavoratore();
  if (!prov.n) return;
  const [primo, ultimo] = righeVisibili();
  const centro = ((scorrimento.scrollTop - binario.offsetTop + scorrimento.clientHeight / 2) / prov.passo) * prov.colonne;
  const mancanti = [];
  for (let i = primo * prov.colonne; i < Math.min(prov.n, (ultimo + 1) * prov.colonne); i++) {
    if (!prov.piccole.has(i) && !prov.inLavoro.has(i)) mancanti.push(i);
  }
  mancanti.sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro));
  for (const indice of mancanti) {
    if (prov.inLavoro.size >= IN_PARALLELO) break;
    const voce = stato.voci[indice];
    if (!lav) { conserva(indice, 'errore'); aggiornaAppesa(indice); continue; }
    prov.inLavoro.add(indice);
    const generazione = prov.generazione;
    voce.prendi().then(
      (file) => {
        if (generazione !== prov.generazione) return;
        lav.postMessage({ id: indice, generazione, file, altezza: ALTEZZA_PICCOLA });
      },
      (errore) => {
        if (generazione !== prov.generazione) return;
        prov.inLavoro.delete(indice);
        conserva(indice, errore && errore.message === 'permesso' ? 'permesso' : errore && errore.name === 'NotFoundError' ? 'sparito' : 'errore');
        aggiornaAppesa(indice);
        pompa();
      },
    );
  }
}

let disegnoInAttesa = false;
scorrimento.addEventListener('scroll', () => {
  if (disegnoInAttesa) return;
  disegnoInAttesa = true;
  requestAnimationFrame(() => { disegnoInAttesa = false; disegnaProvino(); });
});

// Scegliere una foto sul provino: la cerchia la matita rossa.
// Con "fuoco" il fuoco della tastiera la segue; con "mostra" il provino scorre fino a lei.
function selezionaSulProvino(indice, { fuoco = false, mostra = true } = {}) {
  if (!prov.n || indice < 0 || indice >= prov.n) return;
  const vecchia = trovaFotogramma(prov.selezionata);
  if (vecchia) { vecchia.setAttribute('aria-selected', 'false'); vecchia.tabIndex = -1; }
  prov.selezionata = indice;
  if (mostra && prov.passo) {
    const cima = binario.offsetTop + cimaStriscia(Math.floor(indice / prov.colonne));
    if (cima < scorrimento.scrollTop) scorrimento.scrollTop = cima - prov.spazio;
    else if (cima + prov.passo > scorrimento.scrollTop + scorrimento.clientHeight) scorrimento.scrollTop = cima + prov.passo - scorrimento.clientHeight + prov.spazio;
  }
  disegnaProvino();
  const nuova = trovaFotogramma(indice);
  if (nuova) {
    nuova.setAttribute('aria-selected', 'true');
    nuova.tabIndex = 0;
    if (fuoco) nuova.focus({ preventScroll: true });
  }
  aggiornaPortatimbri();
}

binario.addEventListener('click', (e) => {
  const el = e.target.closest('.miniatura');
  if (el) selezionaSulProvino(Number(el.dataset.indice), { fuoco: true });
});
binario.addEventListener('dblclick', (e) => {
  const el = e.target.closest('.miniatura');
  if (el) entraInCameraOscura(Number(el.dataset.indice));
});
binario.addEventListener('keydown', (e) => {
  if (!prov.n || e.altKey || e.ctrlKey || e.metaKey) return;
  const i = prov.selezionata, c = prov.colonne;
  const perPagina = Math.max(1, Math.floor(scorrimento.clientHeight / prov.passo)) * c;
  const dove = {
    ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + c, ArrowUp: i - c,
    Home: 0, End: prov.n - 1, PageDown: i + perPagina, PageUp: i - perPagina,
  }[e.key];
  if (dove !== undefined) {
    e.preventDefault();
    selezionaSulProvino(Math.max(0, Math.min(prov.n - 1, dove)), { fuoco: true });
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    entraInCameraOscura(i);
  }
});

// Con la finestra o il testo più grande cambiano le misure: si ridisegna tenendo ferma la foto scelta
function rimisuraProvino() {
  if (!prov.n || provinoZona.hidden) return;
  const cima = (scorrimento.scrollTop - binario.offsetTop) / prov.passo * prov.colonne;
  for (const el of prov.strisce.values()) staccaStriscia(el);
  prov.strisce.clear();
  misuraProvino();
  scorrimento.scrollTop = binario.offsetTop + (cima / prov.colonne) * prov.passo;
  disegnaProvino();
  const scelta = trovaFotogramma(prov.selezionata);
  if (scelta) { scelta.setAttribute('aria-selected', 'true'); scelta.tabIndex = 0; }
}
window.addEventListener('resize', rimisuraProvino);
new MutationObserver(rimisuraProvino).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
