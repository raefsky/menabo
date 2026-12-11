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
const pronte = new Map(); // indice -> Promise<{ url, larghezza, altezza } | { problema }>

function prepara(indice) {
  if (pronte.has(indice)) return pronte.get(indice);
  const voce = stato.voci[indice];
  const lavoro = (async () => {
    if (formatoDi(voce.nome) === 'HEIC') return { problema: 'heic' };
    let file;
    try { file = await voce.prendi(); } catch { return { problema: 'sparito' }; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      return { problema: 'rovinato' };
    }
    return { url, larghezza: img.naturalWidth, altezza: img.naturalHeight };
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
  heic: 'Le foto HEIC si potranno guardare in una delle prossime versioni.',
};

async function mostra(indice) {
  if (indice < 0 || indice >= stato.voci.length) return;
  const turno = ++stato.turno;
  stato.indice = indice;
  const voce = stato.voci[indice];
  document.title = `${voce.nome} · Menabò`;
  cmdPrecedente.hidden = indice === 0;
  cmdSuccessiva.hidden = indice === stato.voci.length - 1;

  // L'attesa compare solo se la foto ci mette un po'
  const timer = setTimeout(() => { if (turno === stato.turno) attesa.hidden = false; }, 150);
  const esito = await prepara(indice);
  clearTimeout(timer);
  if (turno !== stato.turno) return; // nel frattempo si è passati a un'altra foto
  attesa.hidden = true;

  if (esito.problema) {
    foto.hidden = true;
    foto.removeAttribute('src');
    cartolinaTitolo.textContent = FRASI_PROBLEMA[esito.problema];
    cartolinaNome.textContent = voce.nome;
    cartolina.hidden = false;
  } else {
    cartolina.hidden = true;
    foto.dataset.larghezza = esito.larghezza;
    foto.dataset.altezza = esito.altezza;
    adatta();
    foto.src = esito.url;
    foto.alt = voce.nome;
    foto.dataset.nome = voce.nome;
    foto.hidden = false;
  }
  annuncio.textContent = `${voce.nome}, ${indice + 1} di ${stato.voci.length}`;

  const vicine = new Set([indice - 1, indice, indice + 1].filter((i) => i >= 0 && i < stato.voci.length));
  lasciaAndare(vicine);
  for (const i of vicine) prepara(i);
}

// La foto occupa tutto lo spazio della finestra, anche quando è piccola
const MARGINE = 16;
function adatta() {
  const w = Number(foto.dataset.larghezza), h = Number(foto.dataset.altezza);
  if (!w || !h) return;
  const scala = Math.min((window.innerWidth - 2 * MARGINE) / w, (window.innerHeight - 2 * MARGINE) / h);
  foto.style.width = Math.round(w * scala) + 'px';
  foto.style.height = Math.round(h * scala) + 'px';
}
window.addEventListener('resize', adatta);

function apriVisore(voci, nomeCartella) {
  lasciaAndare(new Set());
  stato.voci = voci;
  stato.cartella = nomeCartella;
  document.body.classList.add('guardando');
  visore.hidden = false;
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
  document.body.classList.remove('guardando', 'quieto');
  document.title = 'Menabò';
}

const vaiPrecedente = () => mostra(stato.indice - 1);
const vaiSuccessiva = () => mostra(stato.indice + 1);
cmdPrecedente.addEventListener('click', vaiPrecedente);
cmdSuccessiva.addEventListener('click', vaiSuccessiva);

document.addEventListener('keydown', (e) => {
  if (visore.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
  if (document.querySelector('dialog[open]')) return;
  const azioni = {
    ArrowRight: vaiSuccessiva,
    ArrowLeft: vaiPrecedente,
    Home: () => mostra(0),
    End: () => mostra(stato.voci.length - 1),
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
  if (!visore.hidden) {
    timerQuieto = setTimeout(() => document.body.classList.add('quieto'), 2500);
  }
}
document.addEventListener('pointermove', svegliaComandi);
document.addEventListener('keydown', (e) => { if (e.key === 'Tab') svegliaComandi(); });
