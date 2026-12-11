// Il filo: le miniature appese con le mollette, come stampe ad asciugare.
// Compare quando il mouse si avvicina al bordo in basso e si ritira quando si allontana.
// Anche con mille immagini restano nella pagina solo le miniature visibili,
// e le miniature si preparano in un lavoratore a parte, poche alla volta.
const filo = document.getElementById('filo-foto');
const scorrimento = document.getElementById('scorrimento');
const binario = document.getElementById('binario');
const contatore = document.getElementById('contatore');

const filoStato = {
  n: 0,
  passo: 96,            // larghezza di una miniatura, in pixel
  appese: new Map(),    // indice -> elemento nella pagina
  piccole: new Map(),   // indice -> Blob della miniatura, oppure 'heic' o 'errore'
  inLavoro: new Set(),
  generazione: 0,
  selezionata: -1,
};
const MAX_PICCOLE = 2000;
const IN_PARALLELO = 2;
const ALTEZZA_PICCOLA = 160; // pixel: nitida anche sugli schermi ad alta densità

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
      if (generazione !== filoStato.generazione) return;
      filoStato.inLavoro.delete(id);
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
  filoStato.piccole.set(indice, valore);
  if (filoStato.piccole.size > MAX_PICCOLE) {
    const piuVecchia = filoStato.piccole.keys().next().value;
    filoStato.piccole.delete(piuVecchia);
  }
}

function misuraPasso() {
  filoStato.passo = parseFloat(getComputedStyle(document.documentElement).fontSize) * 6;
}

function preparaFilo(voci) {
  svuotaFilo();
  filoStato.n = voci.length;
  misuraPasso();
  binario.style.width = filoStato.n * filoStato.passo + 'px';
  filo.hidden = false;
  filo.classList.add('ritirato');
  scorrimento.scrollLeft = 0;
  disegnaFilo();
}

function svuotaFilo() {
  filoStato.generazione++;
  for (const el of filoStato.appese.values()) staccaAppesa(el);
  filoStato.appese.clear();
  filoStato.piccole.clear();
  filoStato.inLavoro.clear();
  filoStato.selezionata = -1;
  filoStato.n = 0;
  filo.hidden = true;
}

function intervalloVisibile() {
  const primo = Math.max(0, Math.floor(scorrimento.scrollLeft / filoStato.passo) - 4);
  const ultimo = Math.min(filoStato.n - 1, Math.ceil((scorrimento.scrollLeft + scorrimento.clientWidth) / filoStato.passo) + 4);
  return [primo, ultimo];
}

function appendi(indice) {
  const voce = stato.voci[indice];
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'miniatura';
  el.setAttribute('role', 'option');
  el.dataset.indice = indice;
  el.dataset.nome = voce.nome;
  el.setAttribute('aria-label', voce.nome);
  el.setAttribute('aria-selected', String(indice === filoStato.selezionata));
  el.tabIndex = indice === filoStato.selezionata ? 0 : -1;
  el.style.left = indice * filoStato.passo + 'px';
  // Ogni stampa è un po' storta, sempre allo stesso modo
  el.style.setProperty('--storto', (((indice * 37) % 7) - 3) * 0.7 + 'deg');
  const carta = document.createElement('span');
  carta.className = 'carta';
  el.append(carta);
  el.addEventListener('click', () => mostra(indice));
  filoStato.appese.set(indice, el);
  riempiCarta(indice, el);
  binario.append(el);
}

function staccaAppesa(el) {
  const img = el.querySelector('img');
  if (img) URL.revokeObjectURL(img.src);
  el.remove();
}

function riempiCarta(indice, el) {
  const carta = el.firstChild;
  const valore = filoStato.piccole.get(indice);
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
    carta.append(vuota);
  }
}

function aggiornaAppesa(indice) {
  const el = filoStato.appese.get(indice);
  if (el) riempiCarta(indice, el);
}

function disegnaFilo() {
  if (!filoStato.n) return;
  const [primo, ultimo] = intervalloVisibile();
  for (const [indice, el] of filoStato.appese) {
    if (indice < primo || indice > ultimo) { staccaAppesa(el); filoStato.appese.delete(indice); }
  }
  for (let i = primo; i <= ultimo; i++) if (!filoStato.appese.has(i)) appendi(i);
  pompa();
}

// Prepara le miniature mancanti, partendo da quelle al centro del filo
function pompa() {
  const lav = prendiLavoratore();
  if (!filoStato.n) return;
  const [primo, ultimo] = intervalloVisibile();
  const centro = (scorrimento.scrollLeft + scorrimento.clientWidth / 2) / filoStato.passo;
  const mancanti = [];
  for (let i = primo; i <= ultimo; i++) {
    if (!filoStato.piccole.has(i) && !filoStato.inLavoro.has(i)) mancanti.push(i);
  }
  mancanti.sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro));
  for (const indice of mancanti) {
    if (filoStato.inLavoro.size >= IN_PARALLELO) break;
    const voce = stato.voci[indice];
    if (!lav) { conserva(indice, 'errore'); aggiornaAppesa(indice); continue; }
    filoStato.inLavoro.add(indice);
    const generazione = filoStato.generazione;
    voce.prendi().then(
      (file) => {
        if (generazione !== filoStato.generazione) return;
        lav.postMessage({ id: indice, generazione, file, altezza: ALTEZZA_PICCOLA });
      },
      () => {
        if (generazione !== filoStato.generazione) return;
        filoStato.inLavoro.delete(indice);
        conserva(indice, 'errore');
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
  requestAnimationFrame(() => { disegnoInAttesa = false; disegnaFilo(); });
});

// La rotella sul filo lo fa scorrere di lato
scorrimento.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    e.preventDefault();
    scorrimento.scrollLeft += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  }
}, { passive: false });

function selezionaSulFilo(indice) {
  if (!filoStato.n) return;
  const vecchia = filoStato.appese.get(filoStato.selezionata);
  if (vecchia) { vecchia.setAttribute('aria-selected', 'false'); vecchia.tabIndex = -1; }
  filoStato.selezionata = indice;
  contatore.textContent = `${indice + 1} di ${filoStato.n}`;
  // Se la miniatura non si vede, il filo scorre fino a lei
  const sinistra = indice * filoStato.passo;
  if (sinistra < scorrimento.scrollLeft || sinistra + filoStato.passo > scorrimento.scrollLeft + scorrimento.clientWidth) {
    scorrimento.scrollLeft = sinistra - scorrimento.clientWidth / 2 + filoStato.passo / 2;
  }
  disegnaFilo();
  const nuova = filoStato.appese.get(indice);
  if (nuova) {
    nuova.setAttribute('aria-selected', 'true');
    nuova.tabIndex = 0;
    if (filo.contains(document.activeElement)) nuova.focus({ preventScroll: true });
  }
}

// Mostrare e ritirare il filo
let timerFilo = 0;
function mostraFilo() {
  clearTimeout(timerFilo);
  if (filo.classList.contains('ritirato')) {
    filo.classList.remove('ritirato');
    disegnaFilo();
  }
}
function ritiraFilo() {
  clearTimeout(timerFilo);
  filo.classList.add('ritirato');
}
document.addEventListener('pointermove', (e) => {
  if (filo.hidden) return;
  const vicino = e.clientY > window.innerHeight - filo.offsetHeight;
  if (vicino) mostraFilo();
  else if (!filo.classList.contains('ritirato')) {
    clearTimeout(timerFilo);
    timerFilo = setTimeout(ritiraFilo, 400);
  }
});
filo.addEventListener('focusin', () => disegnaFilo());

// Con il testo più grande cambia la misura delle miniature
function rimisuraFilo() {
  if (!filoStato.n) return;
  const centro = scorrimento.scrollLeft / filoStato.passo;
  misuraPasso();
  binario.style.width = filoStato.n * filoStato.passo + 'px';
  for (const [indice, el] of filoStato.appese) el.style.left = indice * filoStato.passo + 'px';
  scorrimento.scrollLeft = centro * filoStato.passo;
  disegnaFilo();
}
window.addEventListener('resize', rimisuraFilo);
new MutationObserver(rimisuraFilo).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
