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

const stato = { voci: [], indice: -1, cartella: '', turno: 0 };

// Le foto vicine si preparano in anticipo, così le frecce rispondono subito.
// Si tengono al massimo tre foto pronte: quella mostrata e le due accanto.
const pronte = new Map(); // indice -> Promise<{ url, larghezza, altezza, peso, data } | { problema }>

function prepara(indice) {
  if (pronte.has(indice)) return pronte.get(indice);
  const voce = stato.voci[indice];
  const lavoro = (async () => {
    let file;
    try { file = await voce.prendi(); } catch { return { problema: 'sparito' }; }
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
};

async function mostra(indice) {
  if (indice < 0 || indice >= stato.voci.length) return;
  const turno = ++stato.turno;
  stato.indice = indice;
  const voce = stato.voci[indice];
  document.title = `${voce.nome} · Menabò`;
  cmdPrecedente.hidden = indice === 0;
  cmdSuccessiva.hidden = indice === stato.voci.length - 1;
  selezionaSulFilo(indice);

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

function apriVisore(voci, nomeCartella) {
  lasciaAndare(new Set());
  stato.voci = voci;
  stato.cartella = nomeCartella;
  document.body.classList.add('guardando');
  visore.hidden = false;
  preparaFilo(voci);
  mostra(0);
  svegliaComandi();
}

function chiudiVisore() {
  stato.turno++;
  lasciaAndare(new Set());
  stato.voci = [];
  stato.indice = -1;
  foto.removeAttribute('src');
  visore.hidden = true;
  svuotaFilo();
  nascondiCartellino();
  document.body.classList.remove('guardando', 'quieto');
  document.title = 'Menabò';
}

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
      ritiraFilo();
    }, 2500);
  }
}
document.addEventListener('pointermove', svegliaComandi);
document.addEventListener('keydown', (e) => { if (e.key === 'Tab') svegliaComandi(); });
