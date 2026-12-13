// Guardare: la foto grande, una alla volta, con le frecce.
const visore = document.getElementById('visore');
const foto = document.getElementById('foto');
const cartolina = document.getElementById('cartolina');
const cartolinaTitolo = document.getElementById('cartolina-titolo');
const cartolinaNome = document.getElementById('cartolina-nome');
const attesa = document.getElementById('attesa');
const annuncio = document.getElementById('annuncio');
const cmdPrecedente = document.getElementById('cmd-precedente');
const cmdSuccessiva = document.getElementById('cmd-successiva');
const contatore = document.getElementById('contatore');
const cmdOscura = document.getElementById('cmd-oscura');
const coloreBarra = document.querySelector('meta[name="theme-color"]');

const stato = { voci: [], indice: -1, cartella: '', turno: 0 };

// Le foto vicine si preparano in anticipo, così le frecce rispondono subito.
// Si tengono al massimo tre foto pronte: quella mostrata e le due accanto.
const pronte = new Map(); // indice -> Promise<{ url, larghezza, altezza, peso, data } | { problema }>

function prepara(indice) {
  if (pronte.has(indice)) return pronte.get(indice);
  const voce = stato.voci[indice];
  const lavoro = (async () => {
    let file;
    try { file = await voce.prendi(); } catch (errore) { return { problema: errore && errore.message === 'permesso' ? 'permesso' : 'sparito' }; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      // Le HEIC le apre solo Safari: altrove non è il file a essere rovinato
      return { problema: formatoDi(voce.nome) === 'HEIC' ? 'heic' : 'rovinato' };
    }
    return { url, larghezza: img.naturalWidth, altezza: img.naturalHeight, peso: file.size, data: file.lastModified };
  })();
  pronte.set(indice, lavoro);
  return lavoro;
}

function lasciaAndare(tenere) {
  for (const [indice, lavoro] of pronte) {
    if (tenere.has(indice)) continue;
    pronte.delete(indice);
    lavoro.then((r) => { if (r.url) URL.revokeObjectURL(r.url); });
  }
}

const FRASI_PROBLEMA = {
  rovinato: 'Questa immagine non si apre. Forse il file è rovinato.',
  sparito: 'Questo file non c\'è più. Forse è stato spostato o cancellato.',
  heic: 'Questo browser non sa aprire le foto HEIC. Su Safari si aprono.',
  permesso: 'Per vedere questa foto serve il permesso sulla sua cartella. Torna al tavolo per darlo.',
};

async function mostra(indice) {
  if (indice < 0 || indice >= stato.voci.length) return;
  const turno = ++stato.turno;
  stato.indice = indice;
  const voce = stato.voci[indice];
  document.title = `${voce.nome} · Menabò`;
  cmdPrecedente.hidden = indice === 0;
  cmdSuccessiva.hidden = indice === stato.voci.length - 1;
  selezionaSulProvino(indice, { mostra: false });
  contatore.textContent = `${indice + 1} di ${stato.voci.length}`;
  aggiornaPortatimbri();
  aggiornaCartolinaTimbro(null);

  // L'attesa compare solo se la foto ci mette un po'
  const timer = setTimeout(() => { if (turno === stato.turno) attesa.hidden = false; }, 150);
  const esito = await prepara(indice);
  clearTimeout(timer);
  if (turno !== stato.turno) return; // nel frattempo si è passati a un'altra foto
  attesa.hidden = true;

  if (esito.problema) {
    foto.hidden = true;
    foto.removeAttribute('src');
    delete foto.dataset.nome;
    cartolinaTitolo.textContent = FRASI_PROBLEMA[esito.problema];
    cartolinaNome.textContent = voce.nome;
    cartolina.hidden = false;
    aggiornaCartolinaTimbro(esito.problema);
    nascondiCartellino();
    nuovaFotoNellaLente(0, 0);
    cmdSistema.hidden = true;
  } else {
    cartolina.hidden = true;
    nuovaFotoNellaLente(esito.larghezza, esito.altezza);
    foto.src = esito.url;
    foto.alt = voce.nome;
    foto.dataset.nome = voce.nome;
    foto.hidden = false;
    riempiCartellino(voce, esito);
    cmdSistema.hidden = false;
  }
  annuncio.textContent = `${voce.nome}, ${indice + 1} di ${stato.voci.length}`;

  const vicine = new Set([indice - 1, indice, indice + 1].filter((i) => i >= 0 && i < stato.voci.length));
  lasciaAndare(vicine);
  for (const i of vicine) prepara(i);
}

// Aprendo una cartella si vede il provino sul tavolo (decisione D20)
function mostraProvino(voci, nomeCartella) {
  if (disponendo) chiudiDisponi({ fuoco: false, ridisegna: false });
  esciDallaCameraOscura({ fuoco: false });
  lasciaAndare(new Set());
  stato.voci = voci;
  stato.indice = 0;
  stato.cartella = nomeCartella;
  document.getElementById('invito-zona').hidden = true;
  cmdOscura.hidden = false;
  document.title = nomeCartella ? `${nomeCartella} · Menabò` : 'Menabò';
  preparaProvino(voci, nomeCartella);
  selezionaSulProvino(0, { fuoco: true });
  annuncio.textContent = `${voci.length === 1 ? 'Una immagine' : voci.length + ' immagini'} sul provino.`;
  aggiornaCmdCollage();
}

// Il tavolo torna vuoto, pronto per un'altra cartella
function svuotaTavolo() {
  if (disponendo) chiudiDisponi({ fuoco: false, ridisegna: false });
  esciDallaCameraOscura({ fuoco: false });
  stato.voci = [];
  stato.indice = -1;
  svuotaProvino();
  cmdOscura.hidden = true;
  document.getElementById('invito-zona').hidden = false;
  document.title = 'Menabò';
  tavoloMostra = { tipo: 'vuota' };
  aggiornaPortatimbri();
  aggiornaCmdCollage();
}

// Dal tavolo alla camera oscura, con la foto scelta
function entraInCameraOscura(indice = prov.selezionata) {
  if (!stato.voci.length || indice < 0) return;
  nascondiEtichetta();
  document.body.classList.add('guardando');
  tavolo.inert = true;
  visore.hidden = false;
  coloreBarra.content = '#141111';
  mostra(indice);
  visore.focus({ preventScroll: true });
  svegliaComandi();
  aggiornaPortatimbri();
}

// Dalla camera oscura al tavolo: il provino mostra la foto che si stava guardando
function esciDallaCameraOscura({ fuoco = true } = {}) {
  if (visore.hidden) return;
  stato.turno++;
  lasciaAndare(new Set());
  foto.removeAttribute('src');
  foto.hidden = true;
  delete foto.dataset.nome;
  visore.hidden = true;
  nascondiCartellino();
  nascondiEtichetta();
  clearTimeout(timerQuieto);
  document.body.classList.remove('guardando', 'quieto');
  tavolo.inert = false;
  coloreBarra.content = '#f1eadb';
  document.title = stato.cartella ? `${stato.cartella} · Menabò` : 'Menabò';
  if (stato.voci.length) selezionaSulProvino(stato.indice, { fuoco });
  aggiornaPortatimbri();
}

cmdOscura.addEventListener('click', () => entraInCameraOscura());
document.getElementById('cmd-tavolo').addEventListener('click', () => esciDallaCameraOscura());

const vaiPrecedente = () => mostra(stato.indice - 1);
const vaiSuccessiva = () => mostra(stato.indice + 1);
cmdPrecedente.addEventListener('click', vaiPrecedente);
cmdSuccessiva.addEventListener('click', vaiSuccessiva);

document.addEventListener('keydown', (e) => {
  if (visore.hidden || document.body.classList.contains('sistemando') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (document.querySelector('dialog[open]')) return;
  const azioni = {
    ArrowRight: vaiSuccessiva,
    ArrowLeft: vaiPrecedente,
    Home: () => mostra(0),
    End: () => mostra(stato.voci.length - 1),
    '+': () => ingrandisciDi(1.25),
    '=': () => ingrandisciDi(1.25),
    '-': () => ingrandisciDi(1 / 1.25),
    '0': adattaAllaFinestra,
    Escape: () => esciDallaCameraOscura(),
  };
  const azione = azioni[e.key];
  if (!azione) return;
  e.preventDefault();
  azione();
});

// Mentre guardi, i comandi si ritirano se il mouse sta fermo, e tornano appena lo muovi
let timerQuieto = 0;
function svegliaComandi() {
  document.body.classList.remove('quieto');
  clearTimeout(timerQuieto);
  if (!visore.hidden && !document.body.classList.contains('sistemando')) {
    timerQuieto = setTimeout(() => {
      document.body.classList.add('quieto');
      nascondiCartellino();
    }, 2500);
  }
}
document.addEventListener('pointermove', svegliaComandi);
document.addEventListener('keydown', (e) => { if (e.key === 'Tab') svegliaComandi(); });
